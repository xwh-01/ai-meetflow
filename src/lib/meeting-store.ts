import prisma from "@/lib/prisma";
import {
  compareExecutionTaskItems,
  getActionItemExecutionState,
  normalizeActionItemDueDate
} from "@/lib/action-item-execution";
import {
  normalizeActionItemPriority,
  normalizeActionItemStatus
} from "@/lib/action-item-fields";
import type {
  ActionItemPriority,
  ActionItemStatus,
  CompletedTaskArchiveItem,
  ExecutionTaskItem,
  MeetingAnalysisResult
} from "@/types/meeting";

export const meetingWithRelationsInclude = {
  decisions: true,
  actionItems: true
};

export interface DecisionEntity {
  id: string;
  meetingId: string;
  text: string;
}

export interface ActionItemEntity {
  id: string;
  meetingId: string;
  task: string;
  owner: string;
  dueDate: string;
  dueDateNormalized: string;
  status: ActionItemStatus;
  priority: ActionItemPriority;
  note: string;
}

export interface MeetingEntity {
  id: string;
  createdAt: Date;
  title: string;
  transcript: string;
  summary: string;
}

export type MeetingWithRelations = MeetingEntity & {
  decisions: DecisionEntity[];
  actionItems: ActionItemEntity[];
};

export type MeetingHistoryListItem = Pick<MeetingEntity, "id" | "title" | "createdAt" | "summary">;
export type RecentMeetingListItem = Pick<MeetingEntity, "id" | "title" | "createdAt">;

interface RawDecisionEntity {
  id: string;
  meetingId: string;
  text: string;
}

interface RawActionItemEntity {
  id: string;
  meetingId: string;
  task: string;
  owner: string;
  dueDate: string;
  dueDateNormalized: string;
  status: string;
  priority: string;
  note: string;
}

interface RawMeetingWithRelations extends MeetingEntity {
  decisions: RawDecisionEntity[];
  actionItems: RawActionItemEntity[];
}

interface RawTaskWithMeetingEntity extends RawActionItemEntity {
  meeting: {
    id: string;
    title: string;
    createdAt: Date;
  };
}

function normalizePersistedDueDate(item: Pick<RawActionItemEntity, "dueDate" | "dueDateNormalized">): string {
  return item.dueDateNormalized || normalizeActionItemDueDate(item.dueDate);
}

function toActionItemEntity(item: RawActionItemEntity): ActionItemEntity {
  return {
    id: item.id,
    meetingId: item.meetingId,
    task: item.task,
    owner: item.owner,
    dueDate: item.dueDate,
    dueDateNormalized: normalizePersistedDueDate(item),
    status: normalizeActionItemStatus(item.status),
    priority: normalizeActionItemPriority(item.priority),
    note: item.note
  };
}

function toExecutionTaskItem(item: RawTaskWithMeetingEntity): ExecutionTaskItem {
  const status = normalizeActionItemStatus(item.status);
  const priority = normalizeActionItemPriority(item.priority);
  const dueDateNormalized = normalizePersistedDueDate(item);

  return {
    id: item.id,
    task: item.task,
    owner: item.owner,
    dueDate: item.dueDate,
    dueDateNormalized,
    status,
    priority,
    note: item.note,
    meetingId: item.meeting.id,
    meetingTitle: item.meeting.title,
    meetingCreatedAt: item.meeting.createdAt.toISOString(),
    executionState: getActionItemExecutionState({
      status,
      dueDate: item.dueDate,
      dueDateNormalized
    })
  };
}

function toCompletedTaskArchiveItem(item: RawTaskWithMeetingEntity): CompletedTaskArchiveItem {
  return {
    id: item.id,
    task: item.task,
    owner: item.owner,
    dueDate: item.dueDate,
    dueDateNormalized: normalizePersistedDueDate(item),
    status: normalizeActionItemStatus(item.status),
    priority: normalizeActionItemPriority(item.priority),
    note: item.note,
    meetingId: item.meeting.id,
    meetingTitle: item.meeting.title,
    meetingCreatedAt: item.meeting.createdAt.toISOString()
  };
}

function toMeetingWithRelations(meeting: RawMeetingWithRelations): MeetingWithRelations {
  return {
    id: meeting.id,
    createdAt: meeting.createdAt,
    title: meeting.title,
    transcript: meeting.transcript,
    summary: meeting.summary,
    decisions: meeting.decisions.map((decision) => ({
      id: decision.id,
      meetingId: decision.meetingId,
      text: decision.text
    })),
    actionItems: meeting.actionItems.map((item) => toActionItemEntity(item))
  };
}

export async function listMeetingsForHistory(): Promise<MeetingHistoryListItem[]> {
  return prisma.meeting.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      createdAt: true,
      summary: true
    }
  });
}

export async function listRecentMeetings(limit = 12): Promise<RecentMeetingListItem[]> {
  return prisma.meeting.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      title: true,
      createdAt: true
    }
  });
}

export async function listOpenExecutionTasks(): Promise<ExecutionTaskItem[]> {
  const actionItems = (await prisma.actionItem.findMany({
    where: {
      status: {
        not: "done"
      }
    },
    include: {
      meeting: {
        select: {
          id: true,
          title: true,
          createdAt: true
        }
      }
    }
  })) as RawTaskWithMeetingEntity[];

  return actionItems.map((item) => toExecutionTaskItem(item)).sort(compareExecutionTaskItems);
}

export async function listCompletedTaskArchiveItems(): Promise<CompletedTaskArchiveItem[]> {
  const actionItems = (await prisma.actionItem.findMany({
    where: {
      status: "done"
    },
    include: {
      meeting: {
        select: {
          id: true,
          title: true,
          createdAt: true
        }
      }
    }
  })) as RawTaskWithMeetingEntity[];

  return actionItems
    .map((item) => toCompletedTaskArchiveItem(item))
    .sort((left, right) => new Date(right.meetingCreatedAt).getTime() - new Date(left.meetingCreatedAt).getTime());
}

export async function countCompletedActionItems(): Promise<number> {
  return prisma.actionItem.count({
    where: {
      status: "done"
    }
  });
}

export async function getMeetingById(meetingId: string): Promise<MeetingWithRelations | null> {
  const meeting = await prisma.meeting.findUnique({
    where: { id: meetingId },
    include: meetingWithRelationsInclude
  });

  return meeting ? toMeetingWithRelations(meeting as RawMeetingWithRelations) : null;
}

export async function updateMeetingContentById(params: {
  meetingId: string;
  title?: string;
  summary?: string;
}): Promise<MeetingWithRelations | null> {
  const { meetingId, title, summary } = params;

  const existing = await prisma.meeting.findUnique({
    where: { id: meetingId },
    select: { id: true }
  });

  if (!existing) {
    return null;
  }

  const updated = await prisma.meeting.update({
    where: { id: meetingId },
    data: {
      ...(title !== undefined ? { title } : {}),
      ...(summary !== undefined ? { summary } : {})
    },
    include: meetingWithRelationsInclude
  });

  return toMeetingWithRelations(updated as RawMeetingWithRelations);
}

export async function deleteMeetingById(meetingId: string): Promise<boolean> {
  const existing = await prisma.meeting.findUnique({
    where: { id: meetingId },
    select: { id: true }
  });

  if (!existing) {
    return false;
  }

  await prisma.meeting.delete({
    where: { id: meetingId }
  });

  return true;
}

export async function createDecisionForMeeting(params: {
  meetingId: string;
  text: string;
}): Promise<DecisionEntity | null> {
  const { meetingId, text } = params;

  const meeting = await prisma.meeting.findUnique({
    where: { id: meetingId },
    select: { id: true }
  });

  if (!meeting) {
    return null;
  }

  const created = await prisma.decision.create({
    data: {
      meetingId,
      text
    }
  });

  return {
    id: created.id,
    meetingId: created.meetingId,
    text: created.text
  };
}

export async function updateDecisionById(params: {
  decisionId: string;
  text?: string;
}): Promise<DecisionEntity | null> {
  const { decisionId, text } = params;

  const existing = await prisma.decision.findUnique({
    where: { id: decisionId }
  });

  if (!existing) {
    return null;
  }

  const updated = await prisma.decision.update({
    where: { id: decisionId },
    data: {
      ...(text !== undefined ? { text } : {})
    }
  });

  return {
    id: updated.id,
    meetingId: updated.meetingId,
    text: updated.text
  };
}

export async function deleteDecisionById(decisionId: string): Promise<boolean> {
  const existing = await prisma.decision.findUnique({
    where: { id: decisionId },
    select: { id: true }
  });

  if (!existing) {
    return false;
  }

  await prisma.decision.delete({
    where: { id: decisionId }
  });

  return true;
}

export async function createActionItemForMeeting(params: {
  meetingId: string;
  task: string;
  owner?: string;
  dueDate?: string;
  status?: ActionItemStatus;
  priority?: ActionItemPriority;
  note?: string;
}): Promise<ActionItemEntity | null> {
  const { meetingId, task, owner, dueDate, status, priority, note } = params;
  const dueDateValue = dueDate ?? "";

  const meeting = await prisma.meeting.findUnique({
    where: { id: meetingId },
    select: { id: true }
  });

  if (!meeting) {
    return null;
  }

  const created = await prisma.actionItem.create({
    data: {
      meetingId,
      task,
      owner: owner ?? "",
      dueDate: dueDateValue,
      dueDateNormalized: normalizeActionItemDueDate(dueDateValue),
      status: status ?? "todo",
      priority: priority ?? "medium",
      note: note ?? ""
    }
  });

  return toActionItemEntity(created as RawActionItemEntity);
}

export async function updateActionItemById(params: {
  actionItemId: string;
  task?: string;
  owner?: string;
  dueDate?: string;
  status?: ActionItemStatus;
  priority?: ActionItemPriority;
  note?: string;
}): Promise<ActionItemEntity | null> {
  const { actionItemId, task, owner, dueDate, status, priority, note } = params;
  const normalizedDueDate = dueDate !== undefined ? normalizeActionItemDueDate(dueDate) : undefined;

  const existing = await prisma.actionItem.findUnique({
    where: { id: actionItemId }
  });

  if (!existing) {
    return null;
  }

  const updated = await prisma.actionItem.update({
    where: { id: actionItemId },
    data: {
      ...(task !== undefined ? { task } : {}),
      ...(owner !== undefined ? { owner } : {}),
      ...(dueDate !== undefined ? { dueDate, dueDateNormalized: normalizedDueDate ?? "" } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(priority !== undefined ? { priority } : {}),
      ...(note !== undefined ? { note } : {})
    }
  });

  return toActionItemEntity(updated as RawActionItemEntity);
}

export async function deleteActionItemById(actionItemId: string): Promise<boolean> {
  const existing = await prisma.actionItem.findUnique({
    where: { id: actionItemId },
    select: { id: true }
  });

  if (!existing) {
    return false;
  }

  await prisma.actionItem.delete({
    where: { id: actionItemId }
  });

  return true;
}

export async function createMeetingRecord(params: {
  transcript: string;
  analysis: MeetingAnalysisResult;
}): Promise<MeetingWithRelations> {
  const { transcript, analysis } = params;

  const meeting = await prisma.meeting.create({
    data: {
      title: analysis.title,
      transcript,
      summary: analysis.summary,
      decisions: {
        create: analysis.keyDecisions.map((decision) => ({ text: decision }))
      },
      actionItems: {
        create: analysis.actionItems.map((item) => ({
          task: item.task,
          owner: item.owner,
          dueDate: item.dueDate,
          dueDateNormalized: normalizeActionItemDueDate(item.dueDate),
          status: "todo",
          priority: "medium",
          note: ""
        }))
      }
    },
    include: meetingWithRelationsInclude
  });

  return toMeetingWithRelations(meeting as RawMeetingWithRelations);
}
