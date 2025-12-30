
export const MEMORY_SIZE_BYTES = 16384; // 16KB
export const PAGE_SIZE_BYTES = 256;
export const TOTAL_FRAMES = MEMORY_SIZE_BYTES / PAGE_SIZE_BYTES; // 64 Frames
export const FRAMES_PER_PROCESS = 10; // 9 Data + 1 Page Table
export const DATA_FRAMES_LIMIT = 9; 
export const VIRTUAL_PAGES_PER_PROCESS = 64; // 16KB virtual space / 256B
export const TOTAL_JOBS = 12;
export const ACCESSES_PER_JOB = 200;

// Probability Distribution for Page Access
// P(i) = 1 / ((i+1) * sqrt(2)) normalized
export const ACCESS_PROBABILITY_CDF: number[] = [];
let sum = 0;
for (let i = 0; i < VIRTUAL_PAGES_PER_PROCESS; i++) {
  sum += 1 / ((i + 1) * Math.sqrt(2));
}
let currentSum = 0;
for (let i = 0; i < VIRTUAL_PAGES_PER_PROCESS; i++) {
  currentSum += 1 / ((i + 1) * Math.sqrt(2));
  ACCESS_PROBABILITY_CDF[i] = currentSum / sum;
}
