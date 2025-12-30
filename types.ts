
export enum ProcessState {
  WAITING = 'WAITING',
  RUNNING = 'RUNNING',
  FINISHED = 'FINISHED'
}

export enum PageReplacementAlgo {
  FIFO = 'FIFO',
  LRU = 'LRU'
}

export enum AccessPattern {
  NORMAL = 'NORMAL', // Probability distribution 1/(i+1)sqrt(2)
  LOOP = 'LOOP'      // Sequential access 0 -> 1 -> ... -> K -> 0
}

export interface PageTableEntry {
  valid: boolean;
  frameNumber: number; // -1 if not in memory
}

export interface SimulationLog {
  id: string;
  timestamp: number;
  processId: number;
  type: 'INFO' | 'ACCESS' | 'FAULT' | 'ALLOC' | 'FINISH';
  message: string;
  details?: string;
}

export interface Process {
  id: number;
  state: ProcessState;
  
  // Memory Management
  pageTableFrame: number; // The physical frame index holding the page table
  allocatedFrames: number[]; // The 9 data frames assigned to this process (Fixed Allocation)
  
  // Page Table (Virtual representation, strictly speaking stored in pageTableFrame)
  pageTable: PageTableEntry[]; 

  // Simulation State
  totalAccesses: number;
  completedAccesses: number;
  pageFaults: number;
  
  // Replacement Algorithm State
  fifoQueue: number[]; // Virtual Page Numbers in order of loading
  lruAccessHistory: Map<number, number>; // VPN -> Last Access Tick
  
  algorithm: PageReplacementAlgo;
  
  // New: Access Pattern Config
  accessPattern: AccessPattern;
  lastAccessedPage: number; // For sequential patterns
}

export interface MemoryFrame {
  id: number;
  isOccupied: boolean;
  ownerProcessId: number | null;
  usageType: 'FREE' | 'PAGE_TABLE' | 'DATA';
  content: string; // "<JobId, PageId>"
}

export interface SimulationState {
  physicalMemory: MemoryFrame[];
  bitmap: boolean[];
  processes: Process[];
  freeFrameCount: number;
  tick: number;
  isRunning: boolean;
  logs: SimulationLog[];
  speed: number;
}
