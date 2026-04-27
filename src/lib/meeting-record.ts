import type {
  ActionItemResponseBody,
  DecisionResponseBody,
  MeetingActionItem,
  MeetingDecision,
  MeetingRecord
} from "@/types/meeting";

import type {
  ActionItemEntity,
  DecisionEntity,
  MeetingWithRelations
} from "@/lib/meeting-store";

export function toMeetingActionItem(item: ActionItemEntity): MeetingActionItem {
  return {
    id: item.id,
    task: item.task,
    owner: item.owner,
    dueDate: item.dueDate,
    dueDateNormalized: item.dueDateNormalized,
    status: item.status,
    priority: item.priority,
    note: item.note
  };
}

export function toActionItemResponseBody(item: ActionItemEntity): ActionItemResponseBody {
  return {
    actionItem: toMeetingActionItem(item)
  };
}

export function toMeetingDecision(decision: DecisionEntity): MeetingDecision {
  return {
    id: decision.id,
    text: decision.text
  };
}

export function toDecisionResponseBody(decision: DecisionEntity): DecisionResponseBody {
  return {
    decision: toMeetingDecision(decision)
  };
}

export function toMeetingRecord(meeting: MeetingWithRelations): MeetingRecord {
  return {
    id: meeting.id,
    createdAt: meeting.createdAt.toISOString(),
    title: meeting.title,
    transcript: meeting.transcript,
    summary: meeting.summary,
    keyDecisions: meeting.decisions.map((decision: DecisionEntity) => toMeetingDecision(decision)),
    actionItems: meeting.actionItems.map((item: ActionItemEntity) => toMeetingActionItem(item))
  };
}


