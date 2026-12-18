import type { FamilyMember, HouseholdTask } from '../types';

export const SENIOR_MOM_POINT_THRESHOLD = 5;

export interface MemberTaskPointsSummary {
  pointsByMemberId: Record<string, number>;
  topChild: {
    member: FamilyMember;
    points: number;
  } | null;
  hasSeniorMomBadge: boolean;
  highestChildPoints: number;
  progressPercent: number;
}

export function computeMemberTaskPoints(
  members: FamilyMember[],
  tasks: HouseholdTask[]
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const m of members) {
    counts[m.id] = 0;
  }
  for (const task of tasks) {
    if (task.status !== 'completed') continue;
    const ownerId = task.completedById || task.assigneeId;
    if (ownerId) {
      counts[ownerId] = (counts[ownerId] ?? 0) + 1;
    }
  }
  return counts;
}

export function computeHouseholdAchievements(
  members: FamilyMember[],
  tasks: HouseholdTask[]
): MemberTaskPointsSummary {
  const pointsByMemberId = computeMemberTaskPoints(members, tasks);
  const childMembers = members.filter((m) => m.systemRole === 'member');

  let topChild: { member: FamilyMember; points: number } | null = null;
  for (const child of childMembers) {
    const pts = pointsByMemberId[child.id] ?? 0;
    if (!topChild || pts > topChild.points) {
      topChild = { member: child, points: pts };
    }
  }

  const highestChildPoints = topChild?.points ?? 0;
  const hasSeniorMomBadge = highestChildPoints >= SENIOR_MOM_POINT_THRESHOLD;
  const progressPercent = Math.min(
    100,
    Math.round((highestChildPoints / SENIOR_MOM_POINT_THRESHOLD) * 100)
  );

  return {
    pointsByMemberId,
    topChild,
    hasSeniorMomBadge,
    highestChildPoints,
    progressPercent,
  };
}

export function getChildPointTier(points: number, language: 'my' | 'en') {
  if (points >= SENIOR_MOM_POINT_THRESHOLD) {
    return {
      label: language === 'my' ? 'ထူးချွန်ကလေး' : 'Champion Helper',
      tone: 'bg-gradient-to-r from-[#265C52] to-[#3F8A68] text-white',
      icon: 'workspace_premium',
    };
  }
  if (points >= 3) {
    return {
      label: language === 'my' ? 'အိမ်မှုစံပြ' : 'Super Helper',
      tone: 'bg-[#FCF0D8] text-[#6E4A10] border border-[#E8B86B]/50',
      icon: 'military_tech',
    };
  }
  if (points >= 1) {
    return {
      label: language === 'my' ? 'ကြယ်ပွင့်လေး' : 'Helper Star',
      tone: 'bg-[#E6F3EC] text-[#1B463E] border border-[#3F8A68]/30',
      icon: 'star',
    };
  }
  return null;
}
