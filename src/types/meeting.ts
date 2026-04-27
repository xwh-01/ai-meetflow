export type ActionItemStatus = "todo" | "doing" | "done";
export type ActionItemPriority = "high" | "medium" | "low";
export type ActionItemExecutionState = "todo" | "doing" | "overdue";

export interface MeetingDecision {
  id: string;
  text: string;
}

export interface MeetingActionItem {
  id: string;
  task: string;
  owner: string;
  dueDate: string;
  dueDateNormalized: string;
  status: ActionItemStatus;
  priority: ActionItemPriority;
  note: string;
}

export interface MeetingRecord {
  id: string;
  createdAt: string;
  title: string;
  transcript: string;
  summary: string;
  keyDecisions: MeetingDecision[];
  actionItems: MeetingActionItem[];
}

export interface MeetingHistoryItem {
  id: string;
  createdAt: string;
  title: string;
  summary: string;
}

export interface MeetingAnalysisActionItem {
  task: string;
  owner: string;
  dueDate: string;
}

export interface MeetingAnalysisResult {
  title: string;
  summary: string;
  keyDecisions: string[];
  actionItems: MeetingAnalysisActionItem[];
}

export interface ExecutionTaskItem {
  id: string;
  task: string;
  owner: string;
  dueDate: string;
  dueDateNormalized: string;
  status: ActionItemStatus;
  priority: ActionItemPriority;
  note: string;
  meetingId: string;
  meetingTitle: string;
  meetingCreatedAt: string;
  executionState: ActionItemExecutionState;
}

export interface CompletedTaskArchiveItem {
  id: string;
  task: string;
  owner: string;
  dueDate: string;
  dueDateNormalized: string;
  status: ActionItemStatus;
  priority: ActionItemPriority;
  note: string;
  meetingId: string;
  meetingTitle: string;
  meetingCreatedAt: string;
}

export interface CreateMeetingRequestBody {
  transcript: string;
}

export interface CreateMeetingResponseBody {
  meeting: MeetingRecord;
}

export interface MeetingListResponseBody {
  meetings: MeetingHistoryItem[];
}

export interface TranscribeAudioResponseBody {
  transcript: string;
  fileName: string;
}

export interface UpdateMeetingRequestBody {
  title?: string;
  summary?: string;
}

export interface DecisionCreateRequestBody {
  text: string;
}

export interface DecisionUpdateRequestBody {
  text?: string;
}

export interface DecisionResponseBody {
  decision: MeetingDecision;
}

export interface DeleteDecisionResponseBody {
  success: true;
}

export interface ActionItemCreateRequestBody {
  task: string;
  owner?: string;
  dueDate?: string;
  status?: ActionItemStatus;
  priority?: ActionItemPriority;
  note?: string;
}

export interface ActionItemUpdateRequestBody {
  task?: string;
  owner?: string;
  dueDate?: string;
  status?: ActionItemStatus;
  priority?: ActionItemPriority;
  note?: string;
}

export interface ActionItemResponseBody {
  actionItem: MeetingActionItem;
}

export interface DeleteActionItemResponseBody {
  success: true;
}

export interface DeleteMeetingResponseBody {
  success: true;
}

export interface ApiErrorResponseBody {
  error: string;
}






