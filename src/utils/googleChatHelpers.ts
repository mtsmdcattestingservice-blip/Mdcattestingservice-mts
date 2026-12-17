export const GOOGLE_CHAT_SCOPES: readonly string[] = [
  'https://www.googleapis.com/auth/chat.admin.delete',
  'https://www.googleapis.com/auth/chat.admin.memberships',
  'https://www.googleapis.com/auth/chat.admin.memberships.readonly',
  'https://www.googleapis.com/auth/chat.admin.spaces',
  'https://www.googleapis.com/auth/chat.admin.spaces.readonly',
  'https://www.googleapis.com/auth/chat.customemojis',
  'https://www.googleapis.com/auth/chat.customemojis.readonly',
  'https://www.googleapis.com/auth/chat.delete',
  'https://www.googleapis.com/auth/chat.memberships',
  'https://www.googleapis.com/auth/chat.memberships.app',
  'https://www.googleapis.com/auth/chat.memberships.readonly',
  'https://www.googleapis.com/auth/chat.messages',
  'https://www.googleapis.com/auth/chat.messages.create',
  'https://www.googleapis.com/auth/chat.messages.reactions',
  'https://www.googleapis.com/auth/chat.messages.reactions.create',
  'https://www.googleapis.com/auth/chat.messages.reactions.readonly',
  'https://www.googleapis.com/auth/chat.messages.readonly',
  'https://www.googleapis.com/auth/chat.spaces',
  'https://www.googleapis.com/auth/chat.spaces.create',
  'https://www.googleapis.com/auth/chat.spaces.readonly',
  'https://www.googleapis.com/auth/chat.users.readstate',
  'https://www.googleapis.com/auth/chat.users.readstate.readonly',
  'https://www.googleapis.com/auth/chat.users.sections',
  'https://www.googleapis.com/auth/chat.users.sections.readonly',
  'https://www.googleapis.com/auth/chat.users.spacesettings',
] as const;

export type ChatErrorKind =
  | 'CHAT_APP_NOT_CONFIGURED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN_WORKSPACE'
  | 'NOT_FOUND'
  | 'BAD_REQUEST'
  | 'SERVER_ERROR'
  | 'NETWORK_ERROR';

export interface ClassifiedChatError {
  kind: ChatErrorKind;
  status: number;
  title: string;
  message: string;
  rawMessage: string;
  requiresReauth: boolean;
  isConsumerAccountHint: boolean;
  consoleUrl?: string;
}

export function buildChatConsoleConfigUrl(projectId: string): string {
  const safeProject = encodeURIComponent(projectId.trim() || 'nice-bridge-gxctm');
  return `https://console.cloud.google.com/apis/api/chat.googleapis.com/hangouts-chat?project=${safeProject}`;
}

export function classifyChatApiError(
  status: number,
  bodyText: string,
  projectId: string
): ClassifiedChatError {
  let rawMessage = bodyText.trim();
  try {
    const parsed = JSON.parse(bodyText) as {
      error?: { message?: string; status?: string };
    };
    if (parsed?.error?.message) {
      rawMessage = parsed.error.message;
    }
  } catch {
    // Keep plain body text if not JSON
  }

  const lower = rawMessage.toLowerCase();
  const consoleUrl = buildChatConsoleConfigUrl(projectId);

  if (
    status === 404 &&
    (lower.includes('google chat app not found') ||
      lower.includes('configure the app in the google cloud console') ||
      lower.includes('chat app not found'))
  ) {
    return {
      kind: 'CHAT_APP_NOT_CONFIGURED',
      status,
      title: 'Google Chat App Configuration Required',
      message:
        rawMessage ||
        'Google Chat app not found. To create a Chat app, turn on the Chat API and configure the app in the Google Cloud Console.',
      rawMessage,
      requiresReauth: false,
      isConsumerAccountHint: false,
      consoleUrl,
    };
  }

  if (status === 401) {
    return {
      kind: 'UNAUTHORIZED',
      status,
      title: 'Google Chat Session Expired',
      message: 'Your Google Chat access token is missing or expired. Sign in with Google again to continue.',
      rawMessage,
      requiresReauth: true,
      isConsumerAccountHint: false,
    };
  }

  if (status === 403) {
    const isConsumerHint =
      lower.includes('workspace') ||
      lower.includes('gmail') ||
      lower.includes('domain') ||
      lower.includes('permission') ||
      lower.includes('insufficient');
    return {
      kind: 'FORBIDDEN_WORKSPACE',
      status,
      title: 'Google Workspace Permission Required',
      message:
        rawMessage ||
        'Access denied by Google Chat. Ensure you are signed in with a Business or Enterprise Google Workspace account (consumer @gmail.com accounts are not supported by the Google Chat API).',
      rawMessage,
      requiresReauth: false,
      isConsumerAccountHint: isConsumerHint,
      consoleUrl,
    };
  }

  if (status === 404) {
    return {
      kind: 'NOT_FOUND',
      status,
      title: 'Resource Not Found',
      message: rawMessage || 'The requested Google Chat space, message, or membership could not be found.',
      rawMessage,
      requiresReauth: false,
      isConsumerAccountHint: false,
    };
  }

  if (status >= 400 && status < 500) {
    return {
      kind: 'BAD_REQUEST',
      status,
      title: 'Google Chat Service Notice',
      message:
        lower.includes('google chat is turned off') || lower.includes('turn on google chat')
          ? 'Google Workspace Chat is currently disabled on this connected account. Use Dani Guide / MTS AI for academic assistance or connect an active Workspace Chat account.'
          : rawMessage || 'Google Chat could not process the request. Please review the entered values and try again.',
      rawMessage,
      requiresReauth: false,
      isConsumerAccountHint: false,
    };
  }

  if (status === 0) {
    return {
      kind: 'NETWORK_ERROR',
      status: 0,
      title: 'Network Connection Error',
      message: rawMessage || 'Could not reach the Google Chat API. Check your internet connection and retry.',
      rawMessage,
      requiresReauth: false,
      isConsumerAccountHint: false,
    };
  }

  return {
    kind: 'SERVER_ERROR',
    status,
    title: 'Google Chat Service Error',
    message: rawMessage || 'Google Chat returned a temporary server error. Please retry shortly.',
    rawMessage,
    requiresReauth: false,
    isConsumerAccountHint: false,
  };
}

export function formatStudentSafeChatError(classified: ClassifiedChatError, mode: 'student' | 'admin'): {
  title: string;
  message: string;
} {
  if (mode === 'admin') {
    return {
      title: `${classified.title}${classified.status > 0 ? ` (HTTP ${classified.status})` : ''}`,
      message: classified.message,
    };
  }
  // Student-facing mode: never display raw HTTP 400 or "Google Chat is turned off" provider diagnostics
  return {
    title: 'Google Workspace Study Chat Unavailable',
    message:
      'Google Workspace Chat is not enabled for this Google account. Your MTS AI academic teacher (Dani Guide) and all MTS study tools remain active and ready.',
  };
}

export function formatSpaceTypeLabel(spaceType?: string): string {
  switch (spaceType) {
    case 'SPACE':
      return 'Named Space';
    case 'GROUP_CHAT':
      return 'Group Chat';
    case 'DIRECT_MESSAGE':
      return 'Direct Message';
    case 'ROOM':
      return 'Room';
    default:
      return 'Space';
  }
}

export function extractResourceId(resourceName?: string): string {
  if (!resourceName) return '';
  const parts = resourceName.split('/').filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : '';
}

export function formatChatTimestamp(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function validateNewSpaceInput(input: {
  displayName: string;
  description?: string;
}): { valid: boolean; error?: string } {
  const name = input.displayName.trim();
  if (!name) {
    return { valid: false, error: 'Space name is required.' };
  }
  if (name.length < 2) {
    return { valid: false, error: 'Space name must be at least 2 characters.' };
  }
  if (name.length > 128) {
    return { valid: false, error: 'Space name must be 128 characters or fewer.' };
  }
  if (input.description && input.description.trim().length > 150) {
    return { valid: false, error: 'Space description must be 150 characters or fewer.' };
  }
  return { valid: true };
}

export function validateMessageInput(text: string): { valid: boolean; error?: string } {
  const trimmed = text.trim();
  if (!trimmed) {
    return { valid: false, error: 'Enter a message before sending.' };
  }
  if (trimmed.length > 4096) {
    return { valid: false, error: 'Message exceeds the 4,096 character Google Chat limit.' };
  }
  return { valid: true };
}

export function validateMemberTarget(input: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = input.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'Enter a user email or Google Chat user resource (users/...).' };
  }
  if (trimmed.startsWith('users/')) {
    if (trimmed.length <= 6) {
      return { valid: false, normalized: '', error: 'Provide a complete resource name such as users/name@domain.com.' };
    }
    return { valid: true, normalized: trimmed };
  }
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(trimmed)) {
    return { valid: false, normalized: '', error: 'Enter a valid Google Workspace email address or users/<id> resource.' };
  }
  return { valid: true, normalized: `users/${trimmed}` };
}

export type ChatMutationAction =
  | {
      type: 'SEND_MESSAGE';
      spaceName: string;
      spaceDisplayName: string;
      text: string;
      threadName?: string;
    }
  | {
      type: 'DELETE_MESSAGE';
      messageName: string;
      spaceDisplayName: string;
      messagePreview: string;
    }
  | {
      type: 'CREATE_SPACE';
      displayName: string;
      description: string;
    }
  | {
      type: 'UPDATE_SPACE';
      spaceName: string;
      currentDisplayName: string;
      displayName: string;
      description: string;
    }
  | {
      type: 'DELETE_SPACE';
      spaceName: string;
      spaceDisplayName: string;
    }
  | {
      type: 'ADD_MEMBER';
      spaceName: string;
      spaceDisplayName: string;
      memberTarget: string;
      role: 'ROLE_MEMBER' | 'ROLE_MANAGER';
    }
  | {
      type: 'REMOVE_MEMBER';
      membershipName: string;
      spaceDisplayName: string;
      memberLabel: string;
    }
  | {
      type: 'ADD_REACTION';
      messageName: string;
      spaceDisplayName: string;
      unicodeEmoji: string;
      messagePreview: string;
    }
  | {
      type: 'REMOVE_REACTION';
      reactionName: string;
      spaceDisplayName: string;
      unicodeEmoji: string;
    }
  | {
      type: 'UPDATE_READ_STATE';
      spaceName: string;
      spaceDisplayName: string;
    }
  | {
      type: 'CREATE_SECTION';
      displayName: string;
    }
  | {
      type: 'UPDATE_SPACE_SETTINGS';
      spaceName: string;
      spaceDisplayName: string;
      muteSetting: 'UNMUTED' | 'MUTED';
      notificationSetting: 'ALL' | 'MAIN_CONVERSATIONS' | 'FOR_YOU' | 'OFF';
    };

export interface ConfirmationDialogSpec {
  title: string;
  summary: string;
  details: { label: string; value: string }[];
  confirmLabel: string;
  destructive: boolean;
}

function truncatePreview(text: string, maxLen = 110): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

export function buildConfirmationSpec(action: ChatMutationAction): ConfirmationDialogSpec {
  switch (action.type) {
    case 'SEND_MESSAGE':
      return {
        title: 'Confirm Send Message to Google Chat',
        summary: `Send this message on your behalf to "${action.spaceDisplayName}"?`,
        details: [
          { label: 'Target Space', value: action.spaceDisplayName },
          { label: 'Message Preview', value: truncatePreview(action.text, 180) },
          ...(action.threadName ? [{ label: 'Thread', value: extractResourceId(action.threadName) }] : []),
        ],
        confirmLabel: 'Confirm & Send Message',
        destructive: false,
      };
    case 'DELETE_MESSAGE':
      return {
        title: 'Permanently Delete Google Chat Message',
        summary: `Delete this message from "${action.spaceDisplayName}"? This action cannot be undone.`,
        details: [
          { label: 'Space', value: action.spaceDisplayName },
          { label: 'Message', value: truncatePreview(action.messagePreview, 160) || '(No text content)' },
        ],
        confirmLabel: 'Delete Message',
        destructive: true,
      };
    case 'CREATE_SPACE':
      return {
        title: 'Confirm Create Google Chat Space',
        summary: `Create a new Google Chat space named "${action.displayName}" in your Workspace?`,
        details: [
          { label: 'Space Name', value: action.displayName },
          ...(action.description ? [{ label: 'Description', value: action.description }] : []),
        ],
        confirmLabel: 'Create Space',
        destructive: false,
      };
    case 'UPDATE_SPACE':
      return {
        title: 'Confirm Update Space Details',
        summary: `Update the metadata for "${action.currentDisplayName}" in Google Chat?`,
        details: [
          { label: 'New Name', value: action.displayName },
          { label: 'Description', value: action.description || '(Empty)' },
        ],
        confirmLabel: 'Save Space Changes',
        destructive: false,
      };
    case 'DELETE_SPACE':
      return {
        title: 'Permanently Delete Google Chat Space',
        summary: `Delete the entire space "${action.spaceDisplayName}" and remove access to its conversation history? This cannot be undone.`,
        details: [
          { label: 'Space Name', value: action.spaceDisplayName },
          { label: 'Resource', value: action.spaceName },
        ],
        confirmLabel: 'Delete Space Permanently',
        destructive: true,
      };
    case 'ADD_MEMBER':
      return {
        title: 'Confirm Add Member to Space',
        summary: `Add ${action.memberTarget.replace(/^users\//, '')} to "${action.spaceDisplayName}"?`,
        details: [
          { label: 'Space', value: action.spaceDisplayName },
          { label: 'User', value: action.memberTarget.replace(/^users\//, '') },
          { label: 'Role', value: action.role === 'ROLE_MANAGER' ? 'Space Manager' : 'Member' },
        ],
        confirmLabel: 'Add Member',
        destructive: false,
      };
    case 'REMOVE_MEMBER':
      return {
        title: 'Confirm Remove Space Member',
        summary: `Remove ${action.memberLabel} from "${action.spaceDisplayName}"?`,
        details: [
          { label: 'Space', value: action.spaceDisplayName },
          { label: 'Member', value: action.memberLabel },
        ],
        confirmLabel: 'Remove Member',
        destructive: true,
      };
    case 'ADD_REACTION':
      return {
        title: 'Confirm Add Emoji Reaction',
        summary: `Add reaction ${action.unicodeEmoji} to this message in "${action.spaceDisplayName}"?`,
        details: [
          { label: 'Reaction', value: action.unicodeEmoji },
          { label: 'Message', value: truncatePreview(action.messagePreview, 120) || '(Attachment / Card)' },
        ],
        confirmLabel: `React with ${action.unicodeEmoji}`,
        destructive: false,
      };
    case 'REMOVE_REACTION':
      return {
        title: 'Confirm Remove Emoji Reaction',
        summary: `Remove your ${action.unicodeEmoji} reaction from this message in "${action.spaceDisplayName}"?`,
        details: [
          { label: 'Space', value: action.spaceDisplayName },
          { label: 'Reaction', value: action.unicodeEmoji },
        ],
        confirmLabel: 'Remove Reaction',
        destructive: true,
      };
    case 'UPDATE_READ_STATE':
      return {
        title: 'Confirm Mark Space as Read',
        summary: `Update your Google Chat read timestamp for "${action.spaceDisplayName}" to now?`,
        details: [{ label: 'Space', value: action.spaceDisplayName }],
        confirmLabel: 'Mark as Read',
        destructive: false,
      };
    case 'CREATE_SECTION':
      return {
        title: 'Confirm Create Custom Chat Section',
        summary: `Create a new Google Chat sidebar section named "${action.displayName}"?`,
        details: [{ label: 'Section Name', value: action.displayName }],
        confirmLabel: 'Create Section',
        destructive: false,
      };
    case 'UPDATE_SPACE_SETTINGS':
      return {
        title: 'Confirm Update Space Notification Settings',
        summary: `Update your personal notification preferences for "${action.spaceDisplayName}"?`,
        details: [
          { label: 'Space', value: action.spaceDisplayName },
          { label: 'Mute State', value: action.muteSetting },
          { label: 'Notification Level', value: action.notificationSetting },
        ],
        confirmLabel: 'Save Notification Settings',
        destructive: false,
      };
  }
}

export function formatStudyShareTemplate(params: {
  mode: 'student' | 'admin';
  senderName: string;
  senderId: string;
  subjectLabel?: string;
}): string {
  const subject = params.subjectLabel || 'Biology · PM&DC 2026';
  if (params.mode === 'admin') {
    return `[MTS MDCAT Mastery — Cohort Notice]\nFrom: ${params.senderName} (${params.senderId})\nSubject Track: ${subject}\n\nUpdate: `;
  }
  return `[MTS Study Discussion — ${subject}]\nStudent: ${params.senderName} (${params.senderId})\nQuestion / Concept to Discuss: `;
}
