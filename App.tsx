import React, { useState, useMemo, useEffect } from 'react';
import { PortfolioNode, NodeType, PortfolioState } from './types';
import { AssetRow } from './components/AssetRow';
import { flattenAndCalculate, calculateTotalCurrentValue, formatCurrency, generateId } from './utils';
import { PieChart, RotateCcw, AlertTriangle, FileJson, X, Copy, Check, Upload } from 'lucide-react';

const STORAGE_KEY_ROOT = 'portfolio_root_v1';
const STORAGE_KEY_CAPITAL = 'portfolio_capital_v1';

const INITIAL_STATE: PortfolioNode = {
  id: 'root',
  name: '总投资组合',
  type: NodeType.GROUP,
  currentValue: 0,
  targetRatio: 1, // 100%
  isExpanded: true,
  children: [
    {
      id: generateId(),
      name: '活钱 (随时要用)',
      type: NodeType.GROUP,
      currentValue: 0,
      targetRatio: 0.1, // 10% of Root
      isExpanded: true,
      children: [
        {
          id: generateId(),
          name: '余额宝/货币基金',
          type: NodeType.ASSET,
          currentValue: 5000,
          targetRatio: 0.8, // 80% of 活钱
          children: []
        },
        {
          id: generateId(),
          name: '银行活期',
          type: NodeType.ASSET,
          currentValue: 2000,
          targetRatio: 0.2, // 20% of 活钱
          children: []
        }
      ]
    },
    {
      id: generateId(),
      name: '稳钱 (半年以上)',
      type: NodeType.GROUP,
      currentValue: 0,
      targetRatio: 0.4, // 40% of Root
      isExpanded: true,
      children: [
         {
          id: generateId(),
          name: '纯债基金',
          type: NodeType.ASSET,
          currentValue: 20000,
          targetRatio: 0.6, // 60% of 稳钱
          children: []
        },
        {
          id: generateId(),
          name: '银行理财(R2)',
          type: NodeType.ASSET,
          currentValue: 10000,
          targetRatio: 0.4, // 40% of 稳钱
          children: []
        }
      ]
    },
    {
      id: generateId(),
      name: '长钱 (三年以上)',
      type: NodeType.GROUP,
      currentValue: 0,
      targetRatio: 0.5, // 50% of Root
      isExpanded: true,
      children: [
        {
          id: generateId(),
          name: '沪深300指数',
          type: NodeType.ASSET,
          currentValue: 25000,
          targetRatio: 0.5, // 50% of 长钱
          children: []
        },
        {
          id: generateId(),
          name: '纳斯达克100',
          type: NodeType.ASSET,
          currentValue: 15000,
          targetRatio: 0.3, // 30% of 长钱
          children: []
        },
        {
          id: generateId(),
          name: '主动权益基金',
          type: NodeType.ASSET,
          currentValue: 5000,
          targetRatio: 0.2, // 20% of 长钱
          children: []
        }
      ]
    }
  ]
};

export default function App() {
  // Load state from local storage or use initial default
  const [rootNode, setRootNode] = useState<PortfolioNode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ROOT);
      return saved ? JSON.parse(saved) : INITIAL_STATE;
    } catch (e) {
      console.error("Failed to load portfolio state", e);
      return INITIAL_STATE;
    }
  });

  const [newCapital, setNewCapital] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_CAPITAL) || '0';
    } catch (e) {
      return '0';
    }
  });

  // Modal State
  const [showDataModal, setShowDataModal] = useState(false);
  const [dataString, setDataString] = useState('');
  const [copySuccess, setCopySuccess] = useState(false);
  const [importMsg, setImportMsg] = useState<{type: 'error' | 'success', text: string} | null>(null);

  // Persist changes to local storage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ROOT, JSON.stringify(rootNode));
    } catch (e) {
      console.error("Failed to save portfolio state", e);
    }
  }, [rootNode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CAPITAL, newCapital);
    } catch (e) {
      console.error("Failed to save capital", e);
    }
  }, [newCapital]);

  const totalCurrentValue = useMemo(() => calculateTotalCurrentValue(rootNode), [rootNode]);
  const safeNewCapital = parseFloat(newCapital) || 0;
  
  const calculatedRoot = useMemo(() => 
    flattenAndCalculate(rootNode, 1, 0, totalCurrentValue, safeNewCapital), 
    [rootNode, totalCurrentValue, safeNewCapital]
  );

  const resetPortfolio = () => {
    if(confirm("确定要重置为默认演示数据吗？这将覆盖当前的缓存。")) {
        setRootNode(INITIAL_STATE);
        setNewCapital('0');
    }
  };

  // -- Import/Export Logic --
  const openDataModal = () => {
    const data = {
      meta: {
        version: 1,
        date: new Date().toISOString(),
        appName: "Professional Portfolio Rebalancer"
      },
      state: {
        root: rootNode,
        newCapital: newCapital
      }
    };
    setDataString(JSON.stringify(data, null, 2));
    setShowDataModal(true);
    setCopySuccess(false);
    setImportMsg(null);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(dataString);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch (err) {
      console.error('Copy failed', err);
    }
  };

  const handleImport = () => {
    try {
      if (!dataString.trim()) return;
      
      const parsed = JSON.parse(dataString);
      
      // Support both wrapped format and direct state dump if user pasted part of it
      const rootData = parsed.state?.root || parsed.root;
      const capitalData = parsed.state?.newCapital || parsed.newCapital;

      if (!rootData || !rootData.id || rootData.type !== NodeType.GROUP) {
         throw new Error("无效的数据格式：找不到有效的根节点配置。");
      }

      setRootNode(rootData);
      if (capitalData !== undefined) {
        setNewCapital(String(capitalData));
      }

      setImportMsg({ type: 'success', text: "配置导入成功！" });
      setTimeout(() => setShowDataModal(false), 1000);

    } catch (e: any) {
      setImportMsg({ type: 'error', text: "导入失败: " + e.message });
    }
  };

  // Grid definition for Desktop: 
  const gridClass = "md:grid md:grid-cols-[minmax(240px,1fr)_130px_90px_260px_160px_80px] md:gap-4";

  return (
    <div className="min-h-screen bg-slate-50 pb-20 relative">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="bg-primary text-white p-2 rounded-lg">
                <PieChart size={24} />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-800 tracking-tight">专业调仓计算器</h1>
                <p className="text-xs text-slate-500">活钱 · 稳钱 · 长钱 | 三笔钱配置模型</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
               {/* Capital Injection Input */}
               <div className="flex flex-col items-end">
                  <label className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">新增资金</label>
                  <div className="relative group">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">¥</span>
                    <input 
                      type="number" 
                      value={newCapital}
                      onChange={(e) => setNewCapital(e.target.value)}
                      className="w-32 md:w-40 pl-7 pr-3 py-2 bg-slate-100 border-transparent focus:bg-white focus:border-accent focus:ring-0 rounded-md font-semibold text-slate-800 text-right transition-all"
                    />
                    {safeNewCapital > 0 && (
                        <div className="absolute top-full mt-1 right-0 text-[10px] text-emerald-600 font-medium whitespace-nowrap">
                            + 加入计算
                        </div>
                    )}
                  </div>
               </div>

               <div className="h-10 w-[1px] bg-slate-200 hidden md:block"></div>

               <div className="flex flex-col items-end min-w-[120px]">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">当前总资产</span>
                  <span className="text-2xl font-bold text-slate-800 leading-none">{formatCurrency(totalCurrentValue)}</span>
                  <span className="text-[10px] text-slate-400 mt-1">
                    目标总资产: {formatCurrency(totalCurrentValue + safeNewCapital)}
                  </span>
               </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 py-8">
        
        {/* Validation Warning Banner */}
        {/* (Optional logic for global validation removed in favor of inline, but keeping layout consistent) */}

        {/* Unified Table Card */}
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
             {/* 
                 Container width logic:
                 Mobile: min-w-full (stacks vertically)
                 Desktop (md+): min-w-[1050px] to accommodate the fixed grid columns + gap
                 This ensures horizontal scrolling on smaller desktop screens instead of clipping
             */}
             <div className="min-w-full md:min-w-[1050px]">
               {/* Tree Header (Desktop) - Using Grid */}
               <div className={`hidden md:grid ${gridClass} items-center px-4 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-200 bg-slate-50/50`}>
                  <div className="pl-2">资产名称</div>
                  <div className="text-right">当前市值</div>
                  <div className="text-right">当前占比</div>
                  <div className="text-left pl-8">目标配置 (分组 % <span className="text-slate-300 mx-1">→</span> 全仓 %)</div>
                  <div className="text-right">目标金额 / 调仓</div>
                  <div className="text-right">操作</div>
               </div>

               {/* The Tree Body */}
               <div>
                  <AssetRow 
                    node={calculatedRoot} 
                    onUpdate={setRootNode} 
                    rootNode={rootNode}
                    onNewCapitalChange={setNewCapital}
                   />
               </div>
             </div>
          </div>
        </div>

        {/* Action Footer */}
        <div className="mt-8 flex justify-between items-center text-slate-500 text-sm">
           <div className="flex gap-4">
             <button onClick={resetPortfolio} className="flex items-center gap-2 hover:text-slate-800 transition-colors">
               <RotateCcw size={14} />
               重置
             </button>
             <button onClick={openDataModal} className="flex items-center gap-2 hover:text-slate-800 transition-colors">
               <FileJson size={14} />
               导入/导出
             </button>
           </div>
           
           <div className="text-right flex gap-4">
             <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> 加仓 (买入)</span>
             <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500"></span> 减仓 (卖出)</span>
           </div>
        </div>
      </main>

      {/* Data Import/Export Modal */}
      {showDataModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2 text-slate-800">
                <div className="p-2 bg-slate-100 rounded-lg">
                   <FileJson size={20} className="text-accent"/>
                </div>
                <div>
                  <h3 className="font-bold text-lg leading-tight">数据导入 / 导出</h3>
                  <p className="text-xs text-slate-500">复制文本备份数据，或粘贴文本恢复数据</p>
                </div>
              </div>
              <button 
                onClick={() => setShowDataModal(false)} 
                className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 p-2 rounded-full transition-all"
              >
                <X size={20} />
              </button>
            </div>
            
            {/* Modal Body */}
            <div className="p-6 flex-1 overflow-hidden flex flex-col gap-3">
              <div className="relative flex-1 flex flex-col">
                <textarea 
                  value={dataString}
                  onChange={(e) => {
                    setDataString(e.target.value);
                    setImportMsg(null);
                  }}
                  className="flex-1 w-full bg-slate-50 border border-slate-200 rounded-lg p-4 font-mono text-xs text-slate-600 focus:bg-white focus:border-accent focus:ring-1 focus:ring-accent outline-none resize-none leading-relaxed"
                  spellCheck={false}
                  placeholder='在此处粘贴 JSON 配置数据...'
                />
                
                {/* Status Message Overlay */}
                {importMsg && (
                   <div className={`absolute bottom-4 left-4 right-4 px-4 py-2 rounded-lg text-xs font-bold shadow-sm flex items-center gap-2 animate-in slide-in-from-bottom-2 ${
                     importMsg.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-rose-50 text-rose-700 border border-rose-100'
                   }`}>
                      {importMsg.type === 'success' ? <Check size={14}/> : <AlertTriangle size={14}/>}
                      {importMsg.text}
                   </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 rounded-b-xl flex justify-between items-center">
              <button 
                onClick={handleCopy}
                className={`flex items-center gap-2 px-4 py-2 bg-white border text-sm font-medium rounded-lg shadow-sm transition-all active:scale-95 ${
                  copySuccess 
                    ? 'border-emerald-200 text-emerald-700 bg-emerald-50' 
                    : 'border-slate-200 text-slate-700 hover:border-accent hover:text-accent'
                }`}
              >
                {copySuccess ? <Check size={16} /> : <Copy size={16} />}
                {copySuccess ? '已复制到剪贴板' : '复制数据 (导出)'}
              </button>
              
              <div className="flex gap-3">
                 <button 
                    onClick={() => setShowDataModal(false)}
                    className="px-4 py-2 text-slate-500 hover:text-slate-700 text-sm font-medium transition-colors"
                 >
                    取消
                 </button>
                 <button 
                    onClick={handleImport}
                    className="flex items-center gap-2 px-6 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-all text-sm font-bold shadow-md hover:shadow-lg active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                    disabled={!dataString.trim()}
                 >
                    <Upload size={16} />
                    导入并覆盖
                 </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}