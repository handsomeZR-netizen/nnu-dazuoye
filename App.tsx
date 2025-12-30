
import React, { useState, useEffect, useReducer, useCallback } from 'react';
import MemoryGrid from './components/MemoryGrid';
import ProcessPanel from './components/ProcessPanel';
import LogPanel from './components/LogPanel';
import ComparisonChart from './components/ComparisonChart';
import { 
  initializeMemory, 
  initializeBitmap, 
  createProcess, 
  findFreeFrames, 
  processMemoryAccess 
} from './services/simulationEngine';
import { 
  SimulationState, 
  ProcessState, 
  Process, 
  PageReplacementAlgo, 
  SimulationLog,
  AccessPattern
} from './types';
import { FRAMES_PER_PROCESS, TOTAL_JOBS, DATA_FRAMES_LIMIT } from './constants';
import { Play, Pause, RotateCcw, Zap } from 'lucide-react';

// --- Reducer for State Management ---

type Action = 
  | { type: 'TICK' }
  | { type: 'TOGGLE_RUN' }
  | { type: 'RESET' }
  | { type: 'SET_SPEED', payload: number }
  | { type: 'ADD_JOB', payload: { pattern: AccessPattern, algo: PageReplacementAlgo } }
  | { type: 'ADD_LOG', payload: SimulationLog };

const initialState: SimulationState = {
  physicalMemory: initializeMemory(),
  bitmap: initializeBitmap(),
  processes: [],
  freeFrameCount: 64, // 16KB / 256B
  tick: 0,
  isRunning: false,
  logs: [],
  speed: 100 
};

const simulationReducer = (state: SimulationState, action: Action): SimulationState => {
  switch (action.type) {
    case 'TOGGLE_RUN':
      return { ...state, isRunning: !state.isRunning };
    case 'SET_SPEED':
      return { ...state, speed: action.payload };
    case 'RESET':
      // Re-init logic
      const initProcs: Process[] = [];
      // Create 12 jobs, mix FIFO and LRU
      for (let i = 1; i <= TOTAL_JOBS; i++) {
        initProcs.push(createProcess(i, i % 2 === 0 ? PageReplacementAlgo.LRU : PageReplacementAlgo.FIFO));
      }
      return {
        ...initialState,
        processes: initProcs,
        logs: [{
          id: 'init',
          timestamp: 0,
          processId: 0,
          type: 'INFO',
          message: '系统初始化完成',
          details: '12个作业已创建. 内存已清空.'
        }]
      };
    case 'ADD_JOB':
      const newId = state.processes.length > 0 ? Math.max(...state.processes.map(p => p.id)) + 1 : 1;
      const newProc = createProcess(newId, action.payload.algo, action.payload.pattern);
      return {
        ...state,
        processes: [...state.processes, newProc],
        logs: [...state.logs, {
          id: crypto.randomUUID(),
          timestamp: state.tick,
          processId: newId,
          type: 'INFO',
          message: `添加新作业 ${newId} (${action.payload.pattern === AccessPattern.LOOP ? '压力测试' : '常规'})`,
          details: `算法: ${action.payload.algo}`
        }]
      };
    case 'ADD_LOG':
      return { ...state, logs: [...state.logs, action.payload] };
    case 'TICK':
      // The Core Logic Loop in Reducer for consistency
      const newState = { ...state, tick: state.tick + 1 };
      let logsToAdd: SimulationLog[] = [];
      
      // 1. Schedule Waiting Jobs (FIXED LOGIC: Use temp variables to prevent race condition)
      // We use a temporary bitmap to track allocations within this single TICK before committing to state
      const tempBitmap = [...newState.bitmap];
      let currentFreeCount = tempBitmap.filter(b => !b).length;
      
      newState.processes = newState.processes.map(p => {
        // Only try to allocate if waiting AND enough space in our temp tracker
        if (p.state === ProcessState.WAITING && currentFreeCount >= FRAMES_PER_PROCESS) {
          
          // Use the tempBitmap to find frames
          const freeIndices = findFreeFrames(tempBitmap, FRAMES_PER_PROCESS);
          
          if (freeIndices.length === FRAMES_PER_PROCESS) {
            const pageTableFrame = freeIndices[0];
            const dataFrames = freeIndices.slice(1);
            
            // Mark as used in tempBitmap immediately so next process in loop sees them as taken
            freeIndices.forEach(idx => { tempBitmap[idx] = true; });
            currentFreeCount -= FRAMES_PER_PROCESS;
            
            // Update Real Memory State
            newState.physicalMemory[pageTableFrame] = {
              ...newState.physicalMemory[pageTableFrame],
              isOccupied: true,
              ownerProcessId: p.id,
              usageType: 'PAGE_TABLE',
              content: '页表'
            };
            
            dataFrames.forEach(f => {
              newState.physicalMemory[f] = {
                ...newState.physicalMemory[f],
                isOccupied: true,
                ownerProcessId: p.id,
                usageType: 'FREE', // Allocated but no data yet
                content: '预留' // Reserved
              };
            });
            
            logsToAdd.push({
              id: crypto.randomUUID(),
              timestamp: newState.tick,
              processId: p.id,
              type: 'ALLOC',
              message: `作业 ${p.id} 启动`,
              details: `分配页表框: ${pageTableFrame}, 数据框: ${dataFrames.join(',')}`
            });
            
            return {
              ...p,
              state: ProcessState.RUNNING,
              pageTableFrame,
              allocatedFrames: dataFrames
            };
          }
        }
        return p;
      });

      // Update the global bitmap with the changes made during allocation
      newState.bitmap = tempBitmap;

      // 2. Run Running Jobs
      newState.processes = newState.processes.map(p => {
        if (p.state === ProcessState.RUNNING) {
          const result = processMemoryAccess(p, newState.physicalMemory, newState.tick);
          newState.physicalMemory = result.memory; // Update global memory state
          
          if (result.log) logsToAdd.push(result.log);
          
          // Check if just finished
          if (result.proc.state === ProcessState.FINISHED && p.state === ProcessState.RUNNING) {
            logsToAdd.push({
              id: crypto.randomUUID(),
              timestamp: newState.tick,
              processId: p.id,
              type: 'FINISH',
              message: `作业 ${p.id} 执行完毕`,
              details: `总缺页次数: ${result.proc.pageFaults} (${result.proc.accessPattern === AccessPattern.LOOP ? '压力测试' : '常规'})`
            });
            
            // Clean up global bitmap
            const freedFrames = [p.pageTableFrame, ...p.allocatedFrames];
            freedFrames.forEach(f => {
               // Verify it was actually released in result.memory
               if (!result.memory[f].isOccupied) newState.bitmap[f] = false;
            });
          }
          
          return result.proc;
        }
        return p;
      });

      // Sync bitmap just in case any subtle desync happened
      newState.bitmap = newState.physicalMemory.map(f => f.isOccupied);
      newState.logs = [...newState.logs, ...logsToAdd];

      return newState;
    default:
      return state;
  }
};

const App: React.FC = () => {
  const [state, dispatch] = useReducer(simulationReducer, initialState);

  // Initial Load
  useEffect(() => {
    dispatch({ type: 'RESET' });
  }, []);

  // Timer Loop
  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval> | undefined;
    if (state.isRunning) {
      intervalId = setInterval(() => {
        dispatch({ type: 'TICK' });
      }, state.speed);
    }
    return () => clearInterval(intervalId);
  }, [state.isRunning, state.speed]);

  // Check if all done
  const allFinished = state.processes.length > 0 && state.processes.every(p => p.state === ProcessState.FINISHED);
  useEffect(() => {
    if (allFinished && state.isRunning) {
      dispatch({ type: 'TOGGLE_RUN' });
    }
  }, [allFinished, state.isRunning]);

  const addStressTest = () => {
    dispatch({ 
      type: 'ADD_JOB', 
      payload: { 
        pattern: AccessPattern.LOOP, 
        algo: Math.random() > 0.5 ? PageReplacementAlgo.LRU : PageReplacementAlgo.FIFO 
      } 
    });
  };

  return (
    <div className="h-screen bg-[#11111b] text-[#cdd6f4] font-sans p-4 overflow-hidden flex flex-col">
      
      {/* Header with Integrated Controls */}
      <header className="mb-3 flex justify-between items-center border-b border-[#313244] pb-2 shrink-0">
        <div className="flex items-baseline gap-4">
          <h1 className="text-2xl font-serif text-[#cba6f7] tracking-widest">MNEMOSYNE</h1>
          <span className="text-xs text-[#a6adc8] opacity-70">操作系统内存管理仿真系统</span>
        </div>
        
        <div className="flex gap-6 items-center">
           {/* Stats Info */}
           <div className="flex gap-4 text-xs font-mono text-[#a6adc8]">
             <div className="flex flex-col items-end">
                <span className="text-[10px] uppercase opacity-60">时钟 Tick</span>
                <span className="text-white font-bold">{state.tick}</span>
             </div>
             <div className="flex flex-col items-end border-r border-[#313244] pr-4">
                <span className="text-[10px] uppercase opacity-60">空闲页框</span>
                <span><span className="text-[#a6e3a1] font-bold">{state.physicalMemory.filter(f => !f.isOccupied).length}</span> <span className="opacity-50">/ 64</span></span>
             </div>
           </div>

           {/* Speed Control */}
           <div className="flex flex-col items-end gap-1">
             <span className="text-[9px] font-mono text-[#cba6f7]">模拟速度: {state.speed}ms</span>
             <input 
               type="range" 
               min="10" 
               max="1000" 
               step="10"
               value={state.speed} 
               onChange={(e) => dispatch({ type: 'SET_SPEED', payload: Number(e.target.value) })}
               className="w-32 accent-[#cba6f7] h-1.5 bg-[#313244] rounded-lg appearance-none cursor-pointer"
             />
           </div>
           
           {/* Action Buttons */}
           <div className="flex gap-2">
             <button 
                onClick={addStressTest}
                className="flex items-center gap-1 px-3 py-2 rounded bg-[#fab387] hover:bg-[#f9e2af] text-[#11111b] text-xs font-bold transition-all shadow-lg shadow-[#fab387]/20"
                title="添加顺序循环访问作业，导致高缺页率"
             >
               <Zap className="w-3 h-3" />
               +压力测试
             </button>

             <button 
               onClick={() => dispatch({ type: 'TOGGLE_RUN' })}
               disabled={allFinished}
               className={`flex items-center gap-1 px-5 py-2 rounded text-sm font-bold transition-all shadow-lg ${
                 state.isRunning 
                   ? 'bg-[#f38ba8] text-[#11111b] hover:bg-[#eb98c0] shadow-[#f38ba8]/20' 
                   : 'bg-[#a6e3a1] text-[#11111b] hover:bg-[#94e2d5] shadow-[#a6e3a1]/20'
               } disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none`}
             >
               {state.isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
               {state.isRunning ? '暂停' : allFinished ? '完成' : '运行'}
             </button>
             
             <button 
                onClick={() => dispatch({ type: 'RESET' })}
                className="flex items-center gap-1 px-4 py-2 rounded bg-[#313244] hover:bg-[#45475a] border border-[#45475a] text-[#cdd6f4] text-sm shadow-lg shadow-black/20"
             >
               <RotateCcw className="w-3.5 h-3.5" />
               重置
             </button>
           </div>
        </div>
      </header>

      {/* Main Grid - Optimized for full height visibility */}
      <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
        
        {/* Left Col: Memory (Dominant) & Chart (Minor) */}
        <div className="col-span-12 lg:col-span-4 flex flex-col gap-4 h-full min-h-0">
          {/* Memory takes most space */}
          <div className="flex-1 min-h-0">
            <MemoryGrid memory={state.physicalMemory} />
          </div>
          {/* Chart takes fixed smaller space (approx 180px) */}
          <div className="h-44 shrink-0">
            <ComparisonChart processes={state.processes} />
          </div>
        </div>

        {/* Center Col: Processes */}
        <div className="col-span-12 lg:col-span-4 h-full min-h-0">
           <ProcessPanel processes={state.processes} />
        </div>

        {/* Right Col: Logs */}
        <div className="col-span-12 lg:col-span-4 h-full min-h-0">
           <LogPanel logs={state.logs} />
        </div>

      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #181825;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #45475a;
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #585b70;
        }
      `}</style>
    </div>
  );
};

export default App;
