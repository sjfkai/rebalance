export enum NodeType {
  GROUP = 'GROUP',
  ASSET = 'ASSET'
}

export interface PortfolioNode {
  id: string;
  name: string;
  type: NodeType;
  currentValue: number; // User input for Assets, Derived sum for Groups
  targetRatio: number; // Relative Target Ratio (0 to 1) within the parent group. e.g. 0.5 = 50% of parent.
  children: PortfolioNode[];
  isExpanded?: boolean;
}

export interface CalculatedNode extends Omit<PortfolioNode, 'children'> {
  // Ratios
  globalTargetRatio: number; // The calculated global target ratio (0 to 1)
  
  // Derived values for display
  currentGlobalRatio: number;
  currentGroupRatio: number;
  
  // Validation
  childrenTargetRatioSum: number; // Sum of children's targetRatio. Should be <= 1.

  targetValue: number;
  parentTargetValue: number; // The target value of the parent node (used for reverse calculation)
  difference: number; // Action: Buy (+) or Sell (-)
  
  level: number;
  path: string[]; // For ID lookup
  
  children: CalculatedNode[];
}

export interface PortfolioState {
  root: PortfolioNode;
  newCapital: number;
}