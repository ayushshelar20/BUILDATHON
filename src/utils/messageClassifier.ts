import type { ClassMessage, MessageCategory, MessagePriority } from '../types/workspace';

/**
 * Deterministic client-side AI message classifier preview.
 * Mirrors the structured extraction schema returned by a backend LLM service
 * so future API integration is a single drop-in replacement.
 */
export function classifyAcademicMessage(
  rawText: string,
  sender: string,
  channel: ClassMessage['channel']
): ClassMessage {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  // Category detection
  let category: MessageCategory = 'Announcement';
  if (/\b(cancel|cancelled|leave|absent|won'?t be there|not coming|unavailable|off today|suspended)\b/.test(lower)) {
    category = 'Cancellation';
  } else if (/\b(reschedul|shift|shifted|moved|postponed|preponed|instead of|swap|extra class|doubt[- ]clearing|lab \d+.*down|pcs?.*down)\b/.test(lower)) {
    category = 'Rescheduling';
  } else if (/\b(assignment|homework|submission|deadline|submit|quiz|project|journal)\b/.test(lower)) {
    category = 'Assignment';
  } else if (/\b(attendance|shortage|present|absent list|roll call|75%|defaulter)\b/.test(lower)) {
    category = 'Attendance';
  } else if (/\b(maintenance|projector|ac |wifi|network|repair|bulb)\b/.test(lower)) {
    category = 'Other';
  }

  // Urgency detection
  let priority: MessagePriority = 'Low';
  if (
    category === 'Cancellation' ||
    category === 'Attendance' ||
    /\b(urgent|immediate|today|down|mandatory|asap|right now|outage|critical)\b/.test(lower)
  ) {
    priority = 'High';
  } else if (category === 'Rescheduling' || category === 'Assignment' || /\b(tomorrow|friday|monday|deadline|exam)\b/.test(lower)) {
    priority = 'Medium';
  }

  // Entity extraction
  const subjectMatch = text.match(/\b(DBMS Lab|DSA|Maths|Mathematics|DBMS|OS|CN|AI|ML|OOP|SE|Python|Java)\b/i);
  const facultyMatch = text.match(/\b(?:Prof\.?\s+|Dr\.?\s+)?(Patil|Kulkarni|Joshi|Deshmukh)(?:\s+(?:sir|ma'?am))?\b/i);
  const dateMatch = text.match(/\b(today|tomorrow|next monday|monday|tuesday|wednesday|thursday|friday|saturday|\w+\s+\d{1,2})\b/i);
  const timeMatch = text.match(
    /\b((?:after|post|from|at|by)\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?(?:\s*(?:to|-|–)\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)?)?|\d{1,2}(?::\d{2})?\s*(?:am|pm)?\s*(?:to|-|–)\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/i
  );
  const roomMatch = text.match(/\b(Lab\s*\d+|Room\s*\d{2,4}|30[1-9])\b/i);
  const classMatch = text.match(/\b(SY-A|SY-B|TY-A|TY-B|FY-A|FY-B)\b/i);

  const faculty = facultyMatch
    ? `Prof. ${facultyMatch[1].charAt(0).toUpperCase() + facultyMatch[1].slice(1).toLowerCase()}`
    : sender || null;
  const classroom = roomMatch
    ? /^\d+$/.test(roomMatch[1])
      ? `Room ${roomMatch[1]}`
      : roomMatch[1].replace(/\s+/, ' ')
    : null;

  const actionByCategory: Record<MessageCategory, string> = {
    Cancellation: `Identify affected ${classMatch?.[1] || 'class'} slot and run substitute/reschedule recovery.`,
    Rescheduling: `Validate new time slot/room in Class Schedule and publish updated student notice.`,
    Assignment: `Share updated deadline with ${classMatch?.[1] || 'relevant students'} and pin on LMS.`,
    Attendance: `Audit flagged attendance entries and notify students below 75% threshold.`,
    Announcement: `Distribute notice to affected batches and mark reviewed once acknowledged.`,
    Other: `Verify facility status with campus maintenance and monitor schedule impact.`,
  };

  const summary = `${category} detected${subjectMatch ? ` for ${subjectMatch[1]}` : ''}${
    classMatch ? ` (${classMatch[1]})` : ''
  }${dateMatch ? ` on ${dateMatch[1]}` : ''}${timeMatch ? ` (${timeMatch[1]})` : ''}${
    classroom ? ` in ${classroom}` : ''
  }. Urgency rated ${priority}.`;

  return {
    id: `msg-${Date.now()}`,
    sender: sender.trim() || 'Unknown Sender',
    senderRole: 'Reported via Classifier',
    channel,
    rawText: text,
    timestamp: new Date().toISOString(),
    category,
    priority,
    status: 'Pending',
    confidence: Math.min(98, 82 + (subjectMatch ? 5 : 0) + (timeMatch ? 5 : 0) + (classroom ? 4 : 0)),
    entities: {
      subject: subjectMatch ? subjectMatch[1] : null,
      faculty,
      date: dateMatch ? dateMatch[1].charAt(0).toUpperCase() + dateMatch[1].slice(1) : null,
      time: timeMatch ? timeMatch[1] : null,
      classroom,
    },
    requiredAction: actionByCategory[category],
    aiSummary: summary,
    affectedClass: classMatch ? classMatch[1].toUpperCase() : undefined,
  };
}
