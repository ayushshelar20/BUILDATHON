import { getTodayISO } from '../db/index.js';
import { DAY_END, DAY_START, normalizeHourToken } from '../engine/time.js';
import type { DisruptionType, ParsedDisruptionResult, Room, Teacher } from '../types.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function detectDate(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('tomorrow')) {
    const dt = new Date();
    dt.setDate(dt.getDate() + 1);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }
  const isoMatch = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];
  return getTodayISO();
}

function extractTimeRange(text: string): {
  startTime: string | null;
  endTime: string | null;
  hasExplicitTime: boolean;
} {
  const lower = text.toLowerCase();

  // Full-day expressions
  if (
    /\b(entire day|whole day|full day|all day|today all day|unavailable today|on leave today|out today|down today|not working today|not available today)\b/.test(
      lower
    ) &&
    !/\b(after|post|from|before|until|till|between|\d{1,2}\s*(am|pm)|from\s+\d{1,2})\b/.test(lower)
  ) {
    return { startTime: DAY_START, endTime: DAY_END, hasExplicitTime: true };
  }

  // Range: "from 11 to 1", "between 11 AM and 1 PM", "11-12", "11:00-13:00"
  const rangeRegex =
    /(?:between|from)?\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|and|-|–|until|till)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i;
  const rangeMatch = lower.match(rangeRegex);
  if (rangeMatch) {
    const h1 = Number(rangeMatch[1]);
    const m1 = Number(rangeMatch[2] || 0);
    const mer1 = rangeMatch[3];
    const h2 = Number(rangeMatch[4]);
    const m2 = Number(rangeMatch[5] || 0);
    const mer2 = rangeMatch[6];
    if (h1 >= 0 && h1 <= 23 && h2 >= 0 && h2 <= 23) {
      const startTime = normalizeHourToken(h1, mer1, m1);
      const endTime = normalizeHourToken(h2, mer2, m2);
      return { startTime, endTime, hasExplicitTime: true };
    }
  }

  // After / post / from / starting at X
  const afterRegex = /(?:after|post|from|starting(?:\s+at)?|since|onwards?\s+from|w\.?e\.?f\.?)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i;
  const afterMatch = lower.match(afterRegex);
  if (afterMatch) {
    const h = Number(afterMatch[1]);
    const m = Number(afterMatch[2] || 0);
    const mer = afterMatch[3];
    if (h >= 0 && h <= 23) {
      return {
        startTime: normalizeHourToken(h, mer, m),
        endTime: DAY_END,
        hasExplicitTime: true,
      };
    }
  }

  // Before / until / till X
  const beforeRegex = /(?:before|until|till|up\s+to)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i;
  const beforeMatch = lower.match(beforeRegex);
  if (beforeMatch) {
    const h = Number(beforeMatch[1]);
    const m = Number(beforeMatch[2] || 0);
    const mer = beforeMatch[3];
    if (h >= 0 && h <= 23) {
      return {
        startTime: DAY_START,
        endTime: normalizeHourToken(h, mer, m),
        hasExplicitTime: true,
      };
    }
  }

  // "at 11 AM" / "at 1 PM" -> 1-hour slot
  const atRegex = /\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i;
  const atMatch = lower.match(atRegex);
  if (atMatch) {
    const h = Number(atMatch[1]);
    const m = Number(atMatch[2] || 0);
    const mer = atMatch[3];
    if (h >= 0 && h <= 23) {
      const startTime = normalizeHourToken(h, mer, m);
      const endHour = Number(startTime.slice(0, 2)) + 1;
      const endTime = `${String(Math.min(endHour, 23)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      return { startTime, endTime, hasExplicitTime: true };
    }
  }

  // Handle "morning" / "afternoon"
  if (/\b(morning|first half)\b/.test(lower)) {
    return { startTime: '10:00', endTime: '13:00', hasExplicitTime: true };
  }
  if (/\b(afternoon|second half)\b/.test(lower)) {
    return { startTime: '13:00', endTime: '17:00', hasExplicitTime: true };
  }

  return { startTime: null, endTime: null, hasExplicitTime: false };
}

function extractReason(text: string): string {
  const lower = text.toLowerCase();
  const becauseMatch = text.match(/(?:because(?:\s+of)?|due\s+to|as|since|for)\s+([^.]+)/i);
  if (becauseMatch && !/^\d/.test(becauseMatch[1].trim())) {
    return becauseMatch[1].trim();
  }
  if (/\b(pcs?|computers?|systems?|workstations?|machines?|servers?)\b/.test(lower) && /\b(down|broken|not working|failed|outage|crash|issue|offline)\b/.test(lower)) {
    return 'Laboratory computers/equipment outage';
  }
  if (/\b(sick|ill|unwell|medical|doctor|health)\b/.test(lower)) {
    return 'Medical / health leave';
  }
  if (/\b(meeting|workshop|conference|seminar|exam duty|invigilation)\b/.test(lower)) {
    return 'Official academic duty';
  }
  if (/\b(maintenance|repair|renovation|cleaning|ac|projector|power)\b/.test(lower)) {
    return 'Maintenance / infrastructure issue';
  }
  if (/\b(leave|absent|won'?t be there|not coming|not available|unavailable|out of station)\b/.test(lower)) {
    return 'Reported leave / unavailability';
  }
  return text.trim();
}

export function parseDisruptionDeterministic(
  rawMessage: string,
  teachers: Teacher[],
  rooms: Room[]
): ParsedDisruptionResult {
  const trimmed = rawMessage.trim();
  const lower = trimmed.toLowerCase();
  const date = detectDate(trimmed);
  const warnings: string[] = [];

  // Match room first (explicit "lab 2", "room 301", or exact room name)
  let matchedRoom: Room | null = null;
  for (const room of [...rooms].sort((a, b) => b.name.length - a.name.length)) {
    const escaped = escapeRegex(room.name.toLowerCase());
    const pattern = new RegExp(`\\b(?:room\\s*)?${escaped}\\b`, 'i');
    if (pattern.test(lower)) {
      // Avoid matching plain "301" inside a time/number carelessly; rooms are distinct in campus text
      matchedRoom = room;
      break;
    }
  }

  // Match teacher by name
  let matchedTeacher: Teacher | null = null;
  for (const teacher of [...teachers].sort((a, b) => b.name.length - a.name.length)) {
    const escaped = escapeRegex(teacher.name.toLowerCase());
    const pattern = new RegExp(`\\b${escaped}\\b`, 'i');
    if (pattern.test(lower)) {
      matchedTeacher = teacher;
      break;
    }
  }

  // Disambiguate if someone mentions "sir"/"ma'am"/"prof" and a teacher matches
  let resourceType: 'teacher' | 'room' | null = null;
  let resourceId: string | null = null;
  let resourceName: string | null = null;
  let disruptionType: DisruptionType | null = null;

  const isLabEquipmentPhrase = /\b(pc|pcs|computer|computers|system|systems|software|equipment|network|internet|server|lab)\b/.test(lower);

  if (matchedRoom && (!matchedTeacher || lower.includes('room') || lower.includes('lab'))) {
    resourceType = 'room';
    resourceId = matchedRoom.id;
    resourceName = matchedRoom.type === 'classroom' ? `Room ${matchedRoom.name}` : matchedRoom.name;
    disruptionType =
      matchedRoom.type === 'lab' && isLabEquipmentPhrase && /\b(down|broken|fail|not working|offline|issue|outage|repair|pc|computer|software|equipment)\b/.test(lower)
        ? 'lab_equipment_failure'
        : 'room_unavailable';
  } else if (matchedTeacher) {
    resourceType = 'teacher';
    resourceId = matchedTeacher.id;
    resourceName = matchedTeacher.name;
    disruptionType = 'faculty_leave';
  } else {
    // Check if the user mentioned an unknown faculty or room
    const unknownRoomMatch = trimmed.match(/\b(lab\s*\d+|room\s*\d{2,4})\b/i);
    if (unknownRoomMatch) {
      resourceType = 'room';
      resourceName = unknownRoomMatch[1].trim();
      disruptionType = unknownRoomMatch[1].toLowerCase().includes('lab')
        ? 'lab_equipment_failure'
        : 'room_unavailable';
      warnings.push(`"${resourceName}" was not found in Room Management. Please confirm or add it first.`);
    }
  }

  const { startTime, endTime, hasExplicitTime } = extractTimeRange(trimmed);
  const reason = extractReason(trimmed);

  // Special case: "Lab 2 PCs are down today" clearly has "today" => full day
  const impliedFullDayForOutage =
    resourceType === 'room' &&
    /\b(today|all day|full day|entire day|right now|down today|out of order)\b/.test(lower) &&
    !hasExplicitTime;

  const finalStart = impliedFullDayForOutage ? DAY_START : startTime;
  const finalEnd = impliedFullDayForOutage ? DAY_END : endTime;

  const missingFields: string[] = [];
  if (!resourceName || !resourceId) {
    missingFields.push('resource');
  }
  if (!finalStart || !finalEnd) {
    missingFields.push('time_range');
  }

  if (missingFields.length > 0) {
    let clarificationQuestion = 'Could you please clarify the disruption details?';
    if (missingFields.includes('resource') && missingFields.includes('time_range')) {
      clarificationQuestion =
        'Which faculty member, classroom, or lab is affected, and during what time window?';
    } else if (missingFields.includes('resource')) {
      clarificationQuestion = resourceName
        ? `I could not find "${resourceName}" in the active faculty/room records. Did you mean a different resource?`
        : 'Which faculty member, classroom, or laboratory is affected by this disruption?';
    } else if (missingFields.includes('time_range')) {
      const label =
        resourceType === 'teacher' && matchedTeacher
          ? `${matchedTeacher.name} ${matchedTeacher.honorific}`
          : resourceName || 'the resource';
      clarificationQuestion = `From what time is ${label} unavailable? (For example: "after 11 AM", "11 AM to 12 PM", or "entire day".)`;
    }

    return {
      needsClarification: true,
      clarificationQuestion,
      missingFields,
      confidence: 'low',
      parserSource: 'deterministic-nlp',
      extracted: {
        disruptionType,
        resourceType,
        resourceId,
        resourceName,
        date,
        startTime: finalStart,
        endTime: finalEnd,
        reason,
      },
      warnings,
    };
  }

  return {
    needsClarification: false,
    confidence: 'high',
    parserSource: 'deterministic-nlp',
    extracted: {
      disruptionType: disruptionType || 'other',
      resourceType: resourceType!,
      resourceId,
      resourceName,
      date,
      startTime: finalStart,
      endTime: finalEnd,
      reason,
    },
    warnings,
  };
}

export function getAiProviderStatus(): {
  provider: 'gemini' | 'openai' | 'deterministic-nlp';
  llmConfigured: boolean;
  label: string;
} {
  if (process.env.GEMINI_API_KEY?.trim()) {
    return { provider: 'gemini', llmConfigured: true, label: 'Gemini API + Deterministic Guard' };
  }
  if (process.env.OPENAI_API_KEY?.trim()) {
    return { provider: 'openai', llmConfigured: true, label: 'OpenAI API + Deterministic Guard' };
  }
  return {
    provider: 'deterministic-nlp',
    llmConfigured: false,
    label: 'Built-in NLP Parser (No API Key Required)',
  };
}

/**
 * Uses Gemini or OpenAI when an API key is configured in .env.
 * Always falls back cleanly to the deterministic NLP parser on missing keys or API failure.
 * IMPORTANT: AI only extracts structured disruption intent — it NEVER validates schedules.
 */
export async function parseDisruptionMessage(
  rawMessage: string,
  teachers: Teacher[],
  rooms: Room[]
): Promise<ParsedDisruptionResult> {
  const teacherNames = teachers.map((t) => `${t.name} (id:${t.id})`).join(', ');
  const roomNames = rooms.map((r) => `${r.name} [${r.type}] (id:${r.id})`).join(', ');
  const today = getTodayISO();

  const systemPrompt = `You extract structured college timetable disruption details as strict JSON.
Today is ${today}. Academic day is ${DAY_START} to ${DAY_END}.
Known teachers: ${teacherNames}.
Known rooms: ${roomNames}.

Return ONLY valid JSON with this exact shape:
{
  "needsClarification": boolean,
  "clarificationQuestion": string | null,
  "missingFields": string[],
  "disruptionType": "faculty_leave" | "room_unavailable" | "lab_equipment_failure" | "other" | null,
  "resourceType": "teacher" | "room" | null,
  "resourceId": string | null,
  "resourceName": string | null,
  "date": "YYYY-MM-DD",
  "startTime": "HH:MM" | null,
  "endTime": "HH:MM" | null,
  "reason": string
}

RULES:
1. NEVER guess missing times! If a user writes "Patil sir is unavailable." without specifying when (no "today", "after 11", "from 1 PM", "entire day"), set needsClarification=true, startTime=null, endTime=null, missingFields=["time_range"], and ask "From what time is Patil Sir unavailable?".
2. Understand paraphrases: "post 11" / "after 11" => startTime="11:00", endTime="17:00".
3. "entire day" / "whole day" / "down today" => startTime="10:00", endTime="17:00".
4. Do NOT decide replacements or claim anything is conflict-free.`;

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\nMessage: "${rawMessage}"` }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0 },
          }),
        }
      );
      if (response.ok) {
        const data = (await response.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text) as Record<string, unknown>;
          return normalizeLlmResult(parsed, 'gemini', teachers, rooms, today);
        }
      }
    } catch {
      // Fall through to deterministic parser
    }
  }

  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: rawMessage },
          ],
        }),
      });
      if (response.ok) {
        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content;
        if (text) {
          const parsed = JSON.parse(text) as Record<string, unknown>;
          return normalizeLlmResult(parsed, 'openai', teachers, rooms, today);
        }
      }
    } catch {
      // Fall through to deterministic parser
    }
  }

  return parseDisruptionDeterministic(rawMessage, teachers, rooms);
}

function normalizeLlmResult(
  parsed: Record<string, unknown>,
  source: 'gemini' | 'openai',
  teachers: Teacher[],
  rooms: Room[],
  fallbackDate: string
): ParsedDisruptionResult {
  const resourceType = parsed.resourceType === 'teacher' || parsed.resourceType === 'room' ? parsed.resourceType : null;
  let resourceId = typeof parsed.resourceId === 'string' ? parsed.resourceId : null;
  let resourceName = typeof parsed.resourceName === 'string' ? parsed.resourceName : null;

  // Verify LLM-returned IDs actually exist in our database (never trust hallucinated IDs!)
  if (resourceType === 'teacher' && resourceId && !teachers.some((t) => t.id === resourceId)) {
    const byName = teachers.find((t) => t.name.toLowerCase() === (resourceName || '').toLowerCase());
    resourceId = byName ? byName.id : null;
    resourceName = byName ? byName.name : resourceName;
  }
  if (resourceType === 'room' && resourceId && !rooms.some((r) => r.id === resourceId)) {
    const byName = rooms.find((r) => r.name.toLowerCase() === (resourceName || '').toLowerCase().replace(/^room\s+/i, ''));
    resourceId = byName ? byName.id : null;
    resourceName = byName ? byName.name : resourceName;
  }

  const startTime = typeof parsed.startTime === 'string' && /^\d{2}:\d{2}$/.test(parsed.startTime) ? parsed.startTime : null;
  const endTime = typeof parsed.endTime === 'string' && /^\d{2}:\d{2}$/.test(parsed.endTime) ? parsed.endTime : null;

  const missingFields: string[] = [];
  if (!resourceId || !resourceType) missingFields.push('resource');
  if (!startTime || !endTime) missingFields.push('time_range');

  const needsClarification = Boolean(parsed.needsClarification) || missingFields.length > 0;

  return {
    needsClarification,
    clarificationQuestion: needsClarification
      ? typeof parsed.clarificationQuestion === 'string' && parsed.clarificationQuestion
        ? parsed.clarificationQuestion
        : 'Please clarify which resource is affected and the exact time window.'
      : undefined,
    missingFields: missingFields.length > 0 ? missingFields : undefined,
    confidence: needsClarification ? 'low' : 'high',
    parserSource: source,
    extracted: {
      disruptionType: (parsed.disruptionType as DisruptionType) || null,
      resourceType,
      resourceId,
      resourceName,
      date: typeof parsed.date === 'string' ? parsed.date : fallbackDate,
      startTime,
      endTime,
      reason: typeof parsed.reason === 'string' ? parsed.reason : 'Reported disruption',
    },
    warnings: [],
  };
}
