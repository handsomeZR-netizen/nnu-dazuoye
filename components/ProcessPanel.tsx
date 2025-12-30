
import React from 'react';
import { Process, ProcessState, AccessPattern } from '../types';
import { Cpu, Zap, Hourglass, CheckCircle2, AlertTriangle } from 'lucide-react';

interface ProcessPanelProps {
  processes: Process[];
}

const ProcessPanel: React.FC<ProcessPanelProps> = ({ processes }) => {
  const activeProcesses = processes.filter(p => p.state === ProcessState.RUNNING);
  const waitingProcesses = processes.filter(p => p.state === ProcessState.WAITING);
  const finishedProcesses = processes.filter(p => p.state === ProcessState.FINISHED);

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Running Processes */}
      <div className="bg-[#1e1e2e] border border-[#89b4fa]/20 rounded-lg p-4 shadow-xl backdrop-blur-sm flex-1 flex flex-col">
        <h2 className="text-lg font-serif text-[#89b4fa] mb-3 tracking-wider flex items-center gap-2">
          <Cpu className="w-5 h-5" />
          <span>活跃进程 (Running)</span>
        </h2>
        
        <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
          {activeProcesses.length === 0 && (
            <div className="h-full flex items-center justify-center">
                <p className="text-[#585b70] italic">系统空闲中...</p>
            </div>
          )}
          
          <div className="grid grid-cols-2 gap-2">
            {activeProcesses.map(proc => {
               const progress = (proc.completedAccesses / proc.totalAccesses) * 100;
               const faultRate = proc.completedAccesses > 0 ? ((proc.pageFaults / proc.completedAccesses) * 100).toFixed(1) : '0.0';
               const hue = (proc.id * 137.5) % 360;
               const isStressTest = proc.accessPattern === AccessPattern.LOOP;
               
               return (
                <div key={proc.id} className={`bg-[#313244]/40 border-l-2 ${isStressTest ? 'border-[#fab387]' : 'border-[#89b4fa]'} p-2 rounded-r flex flex-col justify-between relative`}>
                  {isStressTest && (
                    <div className="absolute top-1 right-1">
                        <AlertTriangle className="w-3 h-3 text-[#fab387]" />
                    </div>
                  )}
                  <div className="flex justify-between items-center mb-1">
                    <span className={`font-bold text-xs ${isStressTest ? 'text-[#fab387]' : 'text-[#cdd6f4]'}`}>
                        作业 #{proc.id} {isStressTest ? '(压力)' : ''}
                    </span>
                    <span className="text-[9px] font-mono text-[#11111b] bg-[#89b4fa] px-1 rounded">{proc.algorithm}</span>
                  </div>
                  
                  {/* Progress Bar */}
                  <div className="w-full bg-[#181825] h-1.5 rounded-full overflow-hidden mb-1">
                    <div className={`${isStressTest ? 'bg-[#fab387]' : 'bg-[#89b4fa]'} h-full transition-all duration-300`} style={{ width: `${progress}%` }}></div>
                  </div>
                  
                  <div className="flex justify-between text-[10px] font-mono text-[#bac2de] mb-1">
                    <span>进度: {proc.completedAccesses}/{proc.totalAccesses}</span>
                    <span className={`${Number(faultRate) > 30 ? 'text-[#f38ba8]' : 'text-[#a6e3a1]'}`}>缺页率: {faultRate}%</span>
                  </div>

                  {/* Micro Frame Status */}
                  <div className="flex gap-0.5 justify-end">
                     {proc.allocatedFrames.map((f, idx) => {
                       const isOccupied = proc.pageTable.some(pt => pt.valid && pt.frameNumber === f);
                       return (
                         <div 
                            key={idx} 
                            className={`w-1.5 h-1.5 rounded-full ${isOccupied ? `bg-[hsla(${hue},60%,60%,1)]` : 'bg-[#45475a]'}`} 
                            title={`物理页框 ${f}`} 
                         />
                       );
                     })}
                  </div>
                </div>
               );
            })}
          </div>
        </div>
      </div>

      {/* Stats Summary - Compact Horizontal */}
      <div className="bg-[#1e1e2e] border border-[#a6e3a1]/20 rounded-lg p-3 shadow-xl backdrop-blur-sm shrink-0">
        <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-1.5 bg-[#313244]/50 rounded border border-[#45475a]/50 flex flex-col items-center justify-center">
              <Hourglass className="w-4 h-4 text-[#f9e2af] mb-1" />
              <div className="text-lg font-mono text-[#f9e2af] leading-none">{waitingProcesses.length}</div>
              <div className="text-[10px] text-[#a6adc8] mt-1">等待中</div>
            </div>
            <div className="p-1.5 bg-[#313244]/50 rounded border border-[#45475a]/50 flex flex-col items-center justify-center">
               <Zap className="w-4 h-4 text-[#89b4fa] mb-1" />
               <div className="text-lg font-mono text-[#89b4fa] leading-none">{activeProcesses.length}</div>
               <div className="text-[10px] text-[#a6adc8] mt-1">运行中</div>
            </div>
            <div className="p-1.5 bg-[#313244]/50 rounded border border-[#45475a]/50 flex flex-col items-center justify-center">
               <CheckCircle2 className="w-4 h-4 text-[#a6e3a1] mb-1" />
               <div className="text-lg font-mono text-[#a6e3a1] leading-none">{finishedProcesses.length}</div>
               <div className="text-[10px] text-[#a6adc8] mt-1">已完成</div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default ProcessPanel;
