
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Process, ProcessState, PageReplacementAlgo } from '../types';
import { Scale } from 'lucide-react';

interface ComparisonChartProps {
  processes: Process[];
}

const ComparisonChart: React.FC<ComparisonChartProps> = ({ processes }) => {
  const finishedOrRunning = processes.filter(p => p.state !== ProcessState.WAITING);
  
  const data = finishedOrRunning.map(p => ({
    name: `J${p.id}`,
    rate: p.completedAccesses > 0 ? (p.pageFaults / p.completedAccesses) * 100 : 0,
    algo: p.algorithm
  }));

  const fifoAvg = data.filter(d => d.algo === 'FIFO').reduce((acc, curr, _, arr) => acc + curr.rate / (arr.length || 1), 0);
  const lruAvg = data.filter(d => d.algo === 'LRU').reduce((acc, curr, _, arr) => acc + curr.rate / (arr.length || 1), 0);

  return (
    <div className="bg-[#1e1e2e] border border-[#89dceb]/20 rounded-lg p-4 shadow-xl backdrop-blur-sm h-full flex flex-col">
      <div className="flex justify-between items-start mb-2 shrink-0">
        <h2 className="text-lg font-serif text-[#89dceb] tracking-wider flex items-center gap-2">
          <Scale className="w-5 h-5" />
          <span>缺页率分析 (Fault Rate)</span>
        </h2>
        <div className="text-[10px] font-mono text-right">
            <div>FIFO 平均: <span className="text-[#f9e2af]">{fifoAvg.toFixed(1)}%</span></div>
            <div>LRU 平均: <span className="text-[#fab387]">{lruAvg.toFixed(1)}%</span></div>
        </div>
      </div>
      
      <div className="flex-1 w-full min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#313244" vertical={false} />
            <XAxis dataKey="name" stroke="#a6adc8" fontSize={9} tickLine={false} />
            <YAxis stroke="#a6adc8" fontSize={9} unit="%" tickLine={false} />
            <Tooltip 
              contentStyle={{ backgroundColor: '#181825', borderColor: '#89dceb', color: '#cdd6f4', fontSize: '12px' }}
              cursor={{ fill: '#313244', opacity: 0.5 }}
              formatter={(value: number) => [`${value.toFixed(1)}%`, '缺页率']}
              labelFormatter={(label) => `作业 ${label}`}
            />
            <Bar dataKey="rate" radius={[2, 2, 0, 0]}>
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.algo === PageReplacementAlgo.FIFO ? '#f9e2af' : '#fab387'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="flex justify-center gap-4 mt-2 text-[10px] font-mono text-[#a6adc8] shrink-0">
        <div className="flex items-center gap-1">
            <div className="w-2 h-2 bg-[#f9e2af]"></div> FIFO 算法
        </div>
        <div className="flex items-center gap-1">
            <div className="w-2 h-2 bg-[#fab387]"></div> LRU 算法
        </div>
      </div>
    </div>
  );
};

export default ComparisonChart;
