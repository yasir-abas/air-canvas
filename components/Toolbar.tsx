import React from 'react';
import { STROKE_COLORS } from '../constants';

interface ToolbarProps {
  currentColor: string;
  setColor: (color: string) => void;
  onClear: () => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  isDrawing: boolean; // Active drawing state (pinched)
}

const Toolbar: React.FC<ToolbarProps> = ({ 
  currentColor, 
  setColor, 
  onClear, 
  onAnalyze, 
  isAnalyzing,
  isDrawing
}) => {
  return (
    <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 bg-black/60 backdrop-blur-md p-4 rounded-2xl border border-white/10 shadow-2xl flex flex-col items-center gap-4 z-50 max-w-[90vw]">
      
      {/* Status Indicator */}
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider mb-1">
        <div className={`w-2 h-2 rounded-full ${isDrawing ? 'bg-green-500 animate-pulse' : 'bg-gray-500'}`} />
        {isDrawing ? <span className="text-green-400">Writing</span> : <span className="text-gray-400">Hovering (Pinch to Write)</span>}
      </div>

      <div className="flex gap-6 items-center">
        {/* Colors */}
        <div className="flex gap-2">
          {STROKE_COLORS.map((color) => (
            <button
              key={color}
              onClick={() => setColor(color)}
              className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 ${
                currentColor === color ? 'border-white scale-110 shadow-[0_0_10px_currentColor]' : 'border-transparent opacity-70 hover:opacity-100'
              }`}
              style={{ backgroundColor: color }}
              aria-label={`Select color ${color}`}
            />
          ))}
        </div>

        <div className="w-[1px] h-8 bg-white/20 mx-2" />

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={onClear}
            className="px-4 py-2 rounded-lg bg-white/5 hover:bg-red-500/20 text-white/80 hover:text-red-400 border border-white/10 hover:border-red-500/50 transition-all text-sm font-semibold"
          >
            Clear
          </button>

          <button
            onClick={onAnalyze}
            disabled={isAnalyzing}
            className={`px-6 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white border border-white/20 shadow-lg shadow-purple-900/20 transition-all text-sm font-bold flex items-center gap-2 ${
              isAnalyzing ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            {isAnalyzing ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Gemini Thinking...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                Ask Gemini
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Toolbar;