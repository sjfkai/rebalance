import React, { useState, useEffect } from 'react';
import { CalculatedNode, NodeType, PortfolioNode } from '../types';
import { formatCurrency, formatPercent, updateNodeInTree, deleteNodeFromTree, generateId } from '../utils';
import { ChevronRight, ChevronDown, Plus, Trash2, Folder, FileText, PieChart, AlertTriangle, CornerDownRight, ArrowRight } from 'lucide-react';

interface AssetRowProps {
  node: CalculatedNode;
  onUpdate: (updatedRoot: PortfolioNode) => void;
  rootNode: PortfolioNode;
  onNewCapitalChange?: (val: string) => void;
  parentGlobalTargetRatio?: number; // Pass this down to calculate relative ratio from global input
}

export const AssetRow: React.FC<AssetRowProps> = ({ node, onUpdate, rootNode, onNewCapitalChange, parentGlobalTargetRatio = 1 }) => {
  const isRoot = node.level === 0;

  // -- Handlers --

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newRoot = updateNodeInTree(rootNode, node.id, (n) => ({ ...n, name: e.target.value }));
    onUpdate(newRoot);
  };

  const handleValueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value) || 0;
    const newRoot = updateNodeInTree(rootNode, node.id, (n) => ({ ...n, currentValue: val }));
    onUpdate(newRoot);
  };

  // 1. Group Ratio Change (Standard)
  const handleGroupRatioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    const newRatio = isNaN(val) ? 0 : val / 100;
    const newRoot = updateNodeInTree(rootNode, node.id, (n) => ({ ...n, targetRatio: newRatio }));
    onUpdate(newRoot);
  };

  // 2. Global Ratio Change (Reverse Logic)
  // New Group Ratio = Desired Global Ratio / Parent Global Ratio
  const handleGlobalRatioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    if (isNaN(val)) return;
    
    // Avoid division by zero
    if (parentGlobalTargetRatio <= 0.0001) return;

    const desiredGlobalRatio = val / 100;
    const newGroupRatio = desiredGlobalRatio / parentGlobalTargetRatio;

    const newRoot = updateNodeInTree(rootNode, node.id, (n) => ({ ...n, targetRatio: newGroupRatio }));
    onUpdate(newRoot);
  };

  // 3. Target Amount Change (Reverse Logic)
  const handleTargetAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = parseFloat(e.target.value);
      if (isNaN(val)) return;

      if (isRoot) {
          // For Root: New Capital = Target Amount - Total Current
          if (onNewCapitalChange) {
              const newCapitalNeeded = val - node.currentValue;
              onNewCapitalChange(Math.max(0, newCapitalNeeded).toString());
          }
      } else {
          // For Child: Target Ratio = Target Amount / Parent Target Value
          if (node.parentTargetValue && node.parentTargetValue > 0) {
              const newRatio = val / node.parentTargetValue;
              const newRoot = updateNodeInTree(rootNode, node.id, (n) => ({ ...n, targetRatio: newRatio }));
              onUpdate(newRoot);
          }
      }
  };

  // Tree Ops
  const toggleExpand = () => {
    const newRoot = updateNodeInTree(rootNode, node.id, (n) => ({ ...n, isExpanded: !n.isExpanded }));
    onUpdate(newRoot);
  };

  const addChild = (type: NodeType) => {
    const child: PortfolioNode = {
      id: generateId(),
      name: type === NodeType.GROUP ? '新分组' : '新资产',
      type,
      currentValue: 0,
      targetRatio: 0,
      children: [],
      isExpanded: true
    };
    const newRoot = updateNodeInTree(rootNode, node.id, (n) => ({
      ...n,
      children: [...n.children, child],
      isExpanded: true
    }));
    onUpdate(newRoot);
  };

  const handleDelete = () => {
    if (confirm(`确定要删除 "${node.name}" 吗?`)) {
       const newRoot = deleteNodeFromTree(rootNode, node.id);
       onUpdate(newRoot);
    }
  };

  // -- Render Helpers --
  
  // Validation Logic
  const childrenSum = node.childrenTargetRatioSum;
  const hasChildren = node.type === NodeType.GROUP && node.children.length > 0;
  const diff = 1 - childrenSum;
  // Use a small epsilon for float comparison errors
  const isInvalid = hasChildren && Math.abs(diff) > 0.001;

  let alertConfig = { text: '', colorClass: '' };
  if (diff > 0.001) {
      alertConfig = {
          text: `未分配 ${(diff * 100).toFixed(1)}%`,
          colorClass: 'text-amber-600 bg-amber-50 border-amber-200'
      };
  } else if (diff < -0.001) {
      alertConfig = {
          text: `超出 ${(Math.abs(diff) * 100).toFixed(1)}%`,
          colorClass: 'text-rose-600 bg-rose-50 border-rose-200'
      };
  }

  // Colors & Layout
  const diffColor = node.difference > 0 ? 'text-emerald-600 font-bold' : node.difference < 0 ? 'text-rose-600 font-bold' : 'text-slate-300';
  const bgColor = isRoot ? 'bg-slate-100' : node.type === NodeType.GROUP ? 'bg-slate-50/50' : 'bg-white';
  const indent = node.level * 24;
  const targetIndent = Math.max(0, (node.level - 1) * 24);

  // Grid Cols: Name | Current | Current% | Target Config (Group%/Global%) | Action (Diff/Target Amt) | Tools
  const gridClass = "md:grid md:grid-cols-[minmax(240px,1fr)_130px_90px_260px_160px_80px] md:gap-4";

  return (
    <>
      <div className={`group flex flex-col ${gridClass} items-start md:items-center border-b border-slate-200 hover:bg-slate-50 transition-colors ${bgColor} py-3 px-4`}>
        
        {/* COL 1: Name & Validation */}
        <div className="flex flex-col justify-center w-full pl-2 relative min-h-[40px]" style={{ paddingLeft: `${Math.max(8, indent)}px` }}>
          
          <div className="flex items-center w-full">
            {node.type === NodeType.GROUP && !isRoot && (
               <button onClick={toggleExpand} className="mr-1 text-slate-400 hover:text-slate-700 shrink-0 focus:outline-none">
                 {node.isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
               </button>
            )}
            {node.type === NodeType.ASSET && <div className="w-5 shrink-0" />} 
            
            <div className="mr-2 text-slate-500 shrink-0">
               {isRoot ? <PieChart size={18} className="text-slate-800" /> : node.type === NodeType.GROUP ? <Folder size={16} className="text-blue-400" /> : <FileText size={16} className="text-emerald-500" />}
            </div>

            <div className="relative w-full min-w-0">
              <input 
                type="text" 
                value={node.name}
                onChange={handleNameChange}
                disabled={isRoot}
                className={`bg-transparent border-none focus:ring-0 rounded px-1 w-full text-slate-800 truncate ${isRoot ? 'font-bold text-lg' : 'font-medium'}`}
              />
            </div>
          </div>
          
          {/* Validation Message */}
          {isInvalid && (
              <div className={`flex items-center gap-1.5 mt-1.5 text-[10px] px-2 py-1 rounded-md border w-fit shadow-sm animate-in slide-in-from-top-1 fade-in duration-200 ${alertConfig.colorClass}`} 
                   style={{ marginLeft: isRoot ? '26px' : '24px' }}>
                 <AlertTriangle size={12} className="shrink-0" />
                 <span className="font-bold whitespace-nowrap">{alertConfig.text}</span>
              </div>
          )}
        </div>

        {/* COL 2: Current Value */}
        <div className="w-full md:w-auto flex justify-between md:flex-col md:items-end px-2 md:px-0 mt-2 md:mt-0">
            <span className="text-[10px] uppercase text-slate-400 md:hidden self-center font-bold">当前市值</span>
            {node.type === NodeType.ASSET ? (
                 <div className="relative">
                   <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 text-xs">¥</span>
                   <input 
                      type="number"
                      value={node.currentValue || ''}
                      onChange={handleValueChange}
                      placeholder="0"
                      className="w-32 text-right bg-white border border-slate-300 rounded pl-4 pr-2 py-1 text-sm focus:ring-1 focus:ring-accent focus:border-accent outline-none shadow-sm font-mono"
                   />
                 </div>
              ) : (
                <span className="font-mono font-medium text-slate-700">{formatCurrency(node.currentValue)}</span>
              )}
        </div>

        {/* COL 3: Current % */}
        <div className="w-full md:w-auto flex justify-between md:flex-col md:items-end px-2 md:px-0 mt-1 md:mt-0">
             <span className="text-[10px] uppercase text-slate-400 md:hidden font-bold">当前占比</span>
             <div className="text-right">
                <div className="text-xs font-mono font-medium text-slate-600">{formatPercent(node.currentGlobalRatio)}</div>
                {!isRoot && <div className="text-[10px] text-slate-400 hidden md:block">全仓占比</div>}
             </div>
        </div>

        {/* COL 4: Target Config (Group % & Global %) */}
        <div className="w-full md:w-auto mt-3 md:mt-0 border-t md:border-t-0 border-slate-100 pt-2 md:pt-0">
           {!isRoot && (
             <div className="flex items-center" style={{ paddingLeft: `${targetIndent}px` }}>
                {node.level > 1 && <CornerDownRight size={14} className="text-slate-300 mr-2 shrink-0 -ml-1" />}
                
                <div className="bg-slate-50 border border-slate-200 rounded-md p-1 flex items-center gap-2 shadow-sm">
                   {/* Group Ratio Input */}
                   <div className="flex flex-col w-20">
                      <label className="text-[9px] text-slate-400 uppercase font-bold text-center">分组占比</label>
                      <div className="relative">
                         <input 
                            type="number" 
                            min="0" max="100" step="0.1"
                            value={node.targetRatio ? parseFloat((node.targetRatio * 100).toFixed(2)) : ''}
                            onChange={handleGroupRatioChange}
                            className="w-full text-center bg-white border border-slate-300 rounded px-1 py-0.5 text-xs font-bold text-slate-700 focus:border-accent focus:ring-1 focus:ring-accent outline-none"
                         />
                         <span className="absolute right-1 top-1/2 -translate-y-1/2 text-slate-400 text-[9px] pointer-events-none">%</span>
                      </div>
                   </div>

                   <ArrowRight size={12} className="text-slate-300" />

                   {/* Global Ratio Input */}
                   <div className="flex flex-col w-20">
                      <label className="text-[9px] text-slate-400 uppercase font-bold text-center">全仓占比</label>
                      <div className="relative">
                         <input 
                            type="number" 
                            min="0" max="100" step="0.1"
                            value={node.globalTargetRatio ? parseFloat((node.globalTargetRatio * 100).toFixed(2)) : ''}
                            onChange={handleGlobalRatioChange}
                            className="w-full text-center bg-slate-100 border border-transparent hover:bg-white hover:border-slate-300 focus:bg-white focus:border-accent focus:ring-1 focus:ring-accent rounded px-1 py-0.5 text-xs text-slate-600 outline-none transition-all"
                         />
                         <span className="absolute right-1 top-1/2 -translate-y-1/2 text-slate-400 text-[9px] pointer-events-none">%</span>
                      </div>
                   </div>
                </div>
             </div>
           )}
           {isRoot && <div className="text-center text-xs text-slate-400 font-medium">配置基准 (100%)</div>}
        </div>

        {/* COL 5: Action & Target Amount */}
        <div className="w-full md:w-auto mt-3 md:mt-0 border-t md:border-t-0 border-slate-100 pt-2 md:pt-0">
             <div className="flex justify-between items-center md:flex-col md:items-end gap-1">
                 <span className="text-[10px] uppercase text-slate-400 md:hidden font-bold">目标金额 / 调仓</span>
                 
                 {/* Target Amount Input */}
                 <div className="flex items-center justify-end gap-2">
                   <label className="text-[10px] text-slate-400 hidden md:block">目标</label>
                   <div className="relative group/target">
                      <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-slate-400 text-[10px]">¥</span>
                      <input 
                         type="number"
                         value={Math.round(node.targetValue)}
                         onChange={handleTargetAmountChange}
                         className="w-24 text-right bg-slate-50 border-b border-slate-300 focus:border-accent focus:bg-white focus:outline-none px-1 py-0.5 text-xs font-mono text-slate-700 transition-colors"
                      />
                   </div>
                 </div>

                 {/* Difference Display */}
                 <div className="flex items-center justify-end gap-2 mt-1">
                    <span className="text-[10px] text-slate-400 hidden md:block">调仓</span>
                    <span className={`text-xs font-mono ${diffColor}`}>
                      {node.difference > 0 ? '+' : ''}{formatCurrency(node.difference)}
                    </span>
                 </div>
             </div>
        </div>

        {/* COL 6: Tools */}
        <div className="absolute top-3 right-3 md:static md:flex justify-end items-center">
               {node.type === NodeType.GROUP && (
                 <div className="flex bg-white rounded shadow-sm border border-slate-100">
                   <button onClick={() => addChild(NodeType.GROUP)} className="p-1.5 hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-colors border-r border-slate-100" title="添加分组">
                      <Folder size={14} />
                   </button>
                   <button onClick={() => addChild(NodeType.ASSET)} className="p-1.5 hover:bg-emerald-50 text-slate-400 hover:text-emerald-600 transition-colors" title="添加资产">
                      <FileText size={14} />
                   </button>
                 </div>
               )}
               {!isRoot && (
                 <button onClick={handleDelete} className="ml-2 p-1.5 hover:bg-rose-100 text-slate-300 hover:text-rose-600 rounded transition-colors" title="删除">
                   <Trash2 size={14} />
                 </button>
               )}
        </div>

      </div>

      {/* Render Children */}
      {node.type === NodeType.GROUP && node.isExpanded && node.children.map(child => (
        <AssetRow 
           key={child.id} 
           node={child} 
           onUpdate={onUpdate} 
           rootNode={rootNode} 
           onNewCapitalChange={onNewCapitalChange}
           parentGlobalTargetRatio={node.globalTargetRatio}
        />
      ))}
    </>
  );
};