/**
 * The types the web app shares. Types only: none of this code reaches the browser.
 * Export from files without decorators, which the web app's compiler doesn't accept.
 */
export type { AiCallSummary } from './assistant/ai-call.js';
export type { AssistantAnswer } from './assistant/assistant.schema.js';
export type { ToolCalculation } from './assistant/calculator-tools.js';
export type { Calculation, Comparison, LenderResult, LenderRules, LimitApplied } from './calculator/calculator.js';
export type { ClientInputs, InputWarning } from './calculator/client-inputs.js';
export type { LenderRulesInput } from './lenders/lender-rules.schema.js';
export type { SavedScenario } from './scenarios/scenario.schema.js';
