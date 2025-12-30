
import { 
  MemoryFrame, 
  Process, 
  ProcessState, 
  PageReplacementAlgo, 
  SimulationLog,
  PageTableEntry,
  AccessPattern
} from '../types';
import { 
  TOTAL_FRAMES, 
  VIRTUAL_PAGES_PER_PROCESS, 
  FRAMES_PER_PROCESS,
  DATA_FRAMES_LIMIT,
  ACCESS_PROBABILITY_CDF
} from '../constants';

export const initializeMemory = (): MemoryFrame[] => {
  return Array.from({ length: TOTAL_FRAMES }, (_, i) => ({
    id: i,
    isOccupied: false,
    ownerProcessId: null,
    usageType: 'FREE',
    content: '空'
  }));
};

export const initializeBitmap = (): boolean[] => {
  return new Array(TOTAL_FRAMES).fill(false);
};

export const createProcess = (
  id: number, 
  algo: PageReplacementAlgo, 
  pattern: AccessPattern = AccessPattern.NORMAL
): Process => {
  // Initialize Page Table (all invalid initially)
  const pageTable: PageTableEntry[] = Array.from({ length: VIRTUAL_PAGES_PER_PROCESS }, () => ({
    valid: false,
    frameNumber: -1
  }));

  return {
    id,
    state: ProcessState.WAITING,
    pageTableFrame: -1,
    allocatedFrames: [],
    pageTable,
    totalAccesses: 200,
    completedAccesses: 0,
    pageFaults: 0,
    fifoQueue: [],
    lruAccessHistory: new Map(),
    algorithm: algo,
    accessPattern: pattern,
    lastAccessedPage: -1
  };
};

export const findFreeFrames = (bitmap: boolean[], count: number): number[] => {
  const freeIndices: number[] = [];
  for (let i = 0; i < bitmap.length; i++) {
    if (!bitmap[i]) {
      freeIndices.push(i);
      if (freeIndices.length === count) break;
    }
  }
  return freeIndices;
};

// Select a virtual page based on the probability distribution
export const getNextVirtualPage = (proc: Process): number => {
  if (proc.accessPattern === AccessPattern.LOOP) {
    // Loop strictly through 0 to 12 (13 pages). 
    // Since we only have 9 frames, this guarantees 100% miss rate after warmup for LRU/FIFO
    // 13 is chosen because it's > 9 (frames) but small enough to see the loop clearly
    const loopSize = 13; 
    const nextPage = (proc.lastAccessedPage + 1) % loopSize;
    return nextPage;
  }

  // Default: Normal Distribution
  const rand = Math.random();
  for (let i = 0; i < ACCESS_PROBABILITY_CDF.length; i++) {
    if (rand < ACCESS_PROBABILITY_CDF[i]) {
      return i;
    }
  }
  return VIRTUAL_PAGES_PER_PROCESS - 1;
};

// The core function to process a single memory access for a process
export const processMemoryAccess = (
  proc: Process, 
  memory: MemoryFrame[], 
  tick: number
): { proc: Process; memory: MemoryFrame[]; log: SimulationLog | null } => {
  
  const updatedProc = { ...proc };
  const updatedMemory = [...memory];
  let log: SimulationLog | null = null;

  // 1. Generate Virtual Address
  const vPage = getNextVirtualPage(updatedProc);
  updatedProc.lastAccessedPage = vPage; // Update state for sequential access
  
  const offset = Math.floor(Math.random() * 256);
  const virtualAddress = vPage * 256 + offset;
  
  // 2. Check Page Table
  const ptEntry = updatedProc.pageTable[vPage];
  
  let physicalAddress = -1;
  let physContent = '';
  
  if (ptEntry.valid) {
    // HIT
    const frameIndex = ptEntry.frameNumber;
    physicalAddress = frameIndex * 256 + offset;
    physContent = updatedMemory[frameIndex].content;
    
    // Update LRU history
    if (updatedProc.algorithm === PageReplacementAlgo.LRU) {
      updatedProc.lruAccessHistory.set(vPage, tick);
    }

    log = {
      id: crypto.randomUUID(),
      timestamp: tick,
      processId: proc.id,
      type: 'ACCESS',
      message: `访问 虚址:${virtualAddress} (页${vPage}) -> 实址:${physicalAddress}`,
      details: `命中. 内容: ${physContent}`
    };

  } else {
    // MISS (Page Fault)
    updatedProc.pageFaults++;
    
    // Find a frame to use
    let targetFrameIndex = -1;
    
    // Check if we have free slots in our allocated 9 frames
    // We check how many valid entries are in the page table currently mapped to our allocated frames
    const usedFrameCount = updatedProc.pageTable.filter(e => e.valid).length;

    if (usedFrameCount < DATA_FRAMES_LIMIT) {
      // We have space in our fixed allocation set (resident set)
      const framesInUse = new Set(updatedProc.pageTable.filter(e => e.valid).map(e => e.frameNumber));
      targetFrameIndex = updatedProc.allocatedFrames.find(f => !framesInUse.has(f))!;
      
      if (targetFrameIndex === undefined) targetFrameIndex = updatedProc.allocatedFrames[0];

    } else {
      // REPLACEMENT NEEDED
      let victimVPage = -1;

      if (updatedProc.algorithm === PageReplacementAlgo.FIFO) {
        victimVPage = updatedProc.fifoQueue.shift()!;
      } else {
        // LRU
        let minTick = Infinity;
        for (const [vp, t] of updatedProc.lruAccessHistory.entries()) {
          // Only consider pages currently valid
          if (updatedProc.pageTable[vp].valid && t < minTick) {
            minTick = t;
            victimVPage = vp;
          }
        }
      }

      if (victimVPage !== -1) {
        // Invalidate old page
        const oldFrame = updatedProc.pageTable[victimVPage].frameNumber;
        updatedProc.pageTable[victimVPage] = { valid: false, frameNumber: -1 };
        updatedProc.lruAccessHistory.delete(victimVPage);
        targetFrameIndex = oldFrame;
        
        log = {
          id: crypto.randomUUID(),
          timestamp: tick,
          processId: proc.id,
          type: 'FAULT',
          message: `缺页中断: 访问页${vPage}. 淘汰页${victimVPage}.`,
          details: `复用页框 ${targetFrameIndex}`
        };
      }
    }

    // Load new page
    updatedProc.pageTable[vPage] = { valid: true, frameNumber: targetFrameIndex };
    updatedMemory[targetFrameIndex] = {
      ...updatedMemory[targetFrameIndex],
      content: `<作业${proc.id}:页${vPage}>`,
      usageType: 'DATA'
    };

    // Update Algorithmic State
    if (updatedProc.algorithm === PageReplacementAlgo.FIFO) {
      updatedProc.fifoQueue.push(vPage);
    }
    updatedProc.lruAccessHistory.set(vPage, tick);

    // Final calculations for the just-loaded page
    physicalAddress = targetFrameIndex * 256 + offset;
    physContent = updatedMemory[targetFrameIndex].content;

    if (!log) {
       log = {
        id: crypto.randomUUID(),
        timestamp: tick,
        processId: proc.id,
        type: 'FAULT',
        message: `缺页中断: 访问页${vPage}. 调入页框 ${targetFrameIndex}.`,
        details: `读取内容: ${physContent}`
      };
    }
  }

  updatedProc.completedAccesses++;
  if (updatedProc.completedAccesses >= updatedProc.totalAccesses) {
    updatedProc.state = ProcessState.FINISHED;
    // Release Memory
    updatedProc.allocatedFrames.forEach(f => {
      updatedMemory[f] = { ...updatedMemory[f], isOccupied: false, ownerProcessId: null, usageType: 'FREE', content: '空' };
    });
    // Release Page Table Frame
    updatedMemory[updatedProc.pageTableFrame] = { ...updatedMemory[updatedProc.pageTableFrame], isOccupied: false, ownerProcessId: null, usageType: 'FREE', content: '空' };
  }

  return { proc: updatedProc, memory: updatedMemory, log };
};
