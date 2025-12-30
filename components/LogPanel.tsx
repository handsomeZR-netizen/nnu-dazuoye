
import React, { useEffect, useRef } from 'react';
import { SimulationLog } from '../types';
import { ScrollText } from 'lucide-react';

interface LogPanelProps {
  logs: SimulationLog[];
}

const LogPanel: React.FC<LogPanelProps> = ({ logs }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="bg-[#1e1e2e] border border-[#f38ba8]/20 rounded-lg p-4 shadow-xl backdrop-blur-sm h-full flex flex-col">
      <h2 className="text-lg font-serif text-[#f38ba8] mb-2 tracking-wider flex items-center gap-2">
        <ScrollText className="w-5 h-5" />
        <span>系统日志 (System Logs)</span>
      </h2>
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto font-mono text-[10px] leading-relaxed space-y-1.5 pr-2 custom-scrollbar"
      >
        {logs.length === 0 && <span className="text-[#45475a]">暂无日志...</span>}
        {logs.map((log) => {
          let colorClass = 'text-[#cdd6f4]';
          if (log.type === 'FAULT') colorClass = 'text-[#f38ba8]'; // Red
          if (log.type === 'ALLOC') colorClass = 'text-[#f9e2af]'; // Yellow
          if (log.type === 'FINISH') colorClass = 'text-[#a6e3a1]'; // Green
          if (log.type === 'ACCESS') colorClass = 'text-[#89b4fa]'; // Blue

          return (
            <div key={log.id} className="border-b border-[#313244] pb-1 animate-fadeIn hover:bg-[#313244]/30">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="opacity-40 text-[9px] w-10 text-right">T-{log.timestamp}</span>
                <span className={`font-bold px-1 rounded text-[9px] ${log.processId ? 'bg-[#313244] text-[#cdd6f4]' : 'bg-[#45475a] text-[#11111b]'}`}>
                  {log.processId ? `作业${log.processId}` : '系统'}
                </span>
                <span className={`${colorClass} flex-1`}>{log.message}</span>
              </div>
              {log.details && <div className="pl-14 opacity-60 italic text-[#bac2de]">{log.details}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default LogPanel;
