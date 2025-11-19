import React from 'react';
import ARCanvas from './components/ARCanvas';

const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <ARCanvas />
    </div>
  );
};

export default App;