import { PortfolioNode, CalculatedNode, NodeType } from './types';

export const generateId = (): string => Math.random().toString(36).substr(2, 9);

export const formatCurrency = (val: number) => {
  return new Intl.NumberFormat('en-US', {
    style: 'decimal',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(val);
};

export const formatPercent = (val: number) => {
  return new Intl.NumberFormat('en-US', {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(val);
};

// Recursively calculate total current value
export const calculateTotalCurrentValue = (node: PortfolioNode): number => {
  if (node.type === NodeType.ASSET) {
    return node.currentValue;
  }
  return node.children.reduce((sum, child) => sum + calculateTotalCurrentValue(child), 0);
};

// Flatten and decorate the tree with calculated values
export const flattenAndCalculate = (
  node: PortfolioNode,
  parentGlobalTargetRatio: number = 1,
  parentCurrentValue: number = 0,
  totalCurrentValue: number,
  newCapital: number,
  level: number = 0,
  path: string[] = [],
  parentTargetValue: number = 0
): CalculatedNode => {
  
  // 1. Calculate this node's actual current value (if group, sum of children)
  let myCurrentValue = node.currentValue;
  if (node.type === NodeType.GROUP) {
    myCurrentValue = node.children.reduce((sum, child) => {
      return sum + calculateTotalCurrentValue(child);
    }, 0);
  }

  const currentGlobalRatio = totalCurrentValue > 0 ? myCurrentValue / totalCurrentValue : 0;
  const currentGroupRatio = parentCurrentValue > 0 ? myCurrentValue / parentCurrentValue : (level === 0 ? 1 : 0);
  
  // Global Target Ratio = Parent's Global Target * My Relative Target
  const globalTargetRatio = parentGlobalTargetRatio * node.targetRatio;

  // The total pot of money we are aiming for
  const totalTargetPortfolioValue = totalCurrentValue + newCapital;
  
  // Target Value
  const targetValue = totalTargetPortfolioValue * globalTargetRatio;
  
  const difference = targetValue - myCurrentValue;

  const calculatedChildren = node.children.map(child => 
    flattenAndCalculate(
      child, 
      globalTargetRatio, // Pass my global ratio as parent for children
      myCurrentValue, 
      totalCurrentValue, 
      newCapital, 
      level + 1, 
      [...path, node.id],
      targetValue // Pass my target value as parentTargetValue for children
    )
  );

  const childrenTargetRatioSum = node.children.reduce((sum, c) => sum + c.targetRatio, 0);

  return {
    ...node,
    currentValue: myCurrentValue,
    currentGlobalRatio,
    currentGroupRatio,
    globalTargetRatio,
    targetValue,
    parentTargetValue,
    difference,
    level,
    path,
    children: calculatedChildren,
    childrenTargetRatioSum
  };
};

// Update a node in the tree immutably
export const updateNodeInTree = (
  root: PortfolioNode,
  nodeId: string,
  updater: (node: PortfolioNode) => PortfolioNode
): PortfolioNode => {
  if (root.id === nodeId) {
    return updater(root);
  }
  if (root.children) {
    return {
      ...root,
      children: root.children.map(child => updateNodeInTree(child, nodeId, updater))
    };
  }
  return root;
};

// Delete a node
export const deleteNodeFromTree = (root: PortfolioNode, nodeId: string): PortfolioNode => {
  return {
    ...root,
    children: root.children
      .filter(child => child.id !== nodeId)
      .map(child => deleteNodeFromTree(child, nodeId))
  };
};