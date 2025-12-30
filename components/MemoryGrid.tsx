
import React from 'react';
import { MemoryFrame } from '../types';
import { Grid2X2, Box } from 'lucide-react';

interface MemoryGridProps {
  memory: MemoryFrame[];
}

const MemoryGrid: React.FC<MemoryGridProps> = ({ memory }) => {
  return (
    <div className="bg-[#1e1e2e] border border-[#cba6f7]/20 rounded-lg p-3 shadow-2xl backdrop-blur-sm h-full flex flex-col">
      <h2 className="text-base font-serif text-[#cba6f7] mb-2 tracking-wider flex items-center gap-2 shrink-0">
        <Grid2X2 className="w-5 h-5" />
        <span>物理内存视图 (Physical Memory)</span>
      </h2>
      
      {/* 
         使用 grid-rows-8 强制显示 8 行，配合 h-full 填满父容器 
         移除 aspect-square，让格子可以拉伸以适应布局
      */}
      <div className="grid grid-cols-8 grid-rows-8 gap-1 flex-1 min-h-0">
        {memory.map((frame) => {
          let bgColor = 'bg-[#313244]'; // Default empty
          let borderColor = 'border-[#45475a]';
          let textColor = 'text-[#585b70]';

          if (frame.usageType === 'PAGE_TABLE') {
            bgColor = 'bg-[#f9e2af]'; // Yellow/Gold
            borderColor = 'border-[#fab387]';
            textColor = 'text-[#966b42]';
          } else if (frame.usageType === 'DATA') {
            const hue = (frame.ownerProcessId || 0) * 137.5;
            bgColor = `hsla(${hue}, 60%, 40%, 1)`;
            borderColor = `hsla(${hue}, 70%, 60%, 1)`;
            textColor = 'text-white';
          }

          return (
            <div
              key={frame.id}
              className={`
                relative group transition-all duration-300
                border rounded-[2px] flex items-center justify-center text-[9px] font-mono
                ${bgColor} ${borderColor} ${textColor}
                w-full h-full
                hover:scale-110 hover:z-10 cursor-help hover:shadow-lg hover:border-white/50
              `}
            >
              <span className="opacity-80 font-bold transform scale-90">{frame.id}</span>
              
              {/* Tooltip */}
              <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 w-40 p-2 bg-[#11111b]/95 border border-[#cba6f7] text-[#cba6f7] text-xs rounded opacity-0 group-hover:opacity-100 pointer-events-none z-20 transition-opacity shadow-xl">
                <p className="font-bold border-b border-[#cba6f7]/30 mb-1 pb-1">页框号: {frame.id}</p>
                <p>状态: {frame.usageType === 'FREE' ? '空闲' : frame.usageType === 'PAGE_TABLE' ? '页表' : '数据'}</p>
                {frame.ownerProcessId !== null && <p>所属作业: #{frame.ownerProcessId}</p>}
                <p className="truncate">内容: {frame.content}</p>
              </div>
            </div>
          );
        })}
      </div>
      
      {/* Legend */}
      <div className="mt-2 flex gap-3 text-[9px] font-mono text-[#a6adc8] justify-center shrink-0">
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 bg-[#313244] border border-[#45475a]"></div>
          <span>空闲</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 bg-[#f9e2af] border border-[#fab387]"></div>
          <span>页表</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 bg-indigo-500 border border-indigo-400"></div>
          <span>数据</span>
        </div>
      </div>
    </div>
  );
};

export default MemoryGrid;
