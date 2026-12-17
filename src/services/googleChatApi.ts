import {
  classifyChatApiError,
  type ClassifiedChatError,
} from '../utils/googleChatHelpers';
import { getGoogleChatProjectId } from './googleChatAuth';

const CHAT_API_BASE = 'https://chat.googleapis.com/v1';

export class GoogleChatApiError extends Error {
  public readonly classified: ClassifiedChatError;

  constructor(classified: ClassifiedChatError) {
    super(classified.message);
    this.name = 'GoogleChatApiError';
    this.classified = classified;
  }
}

export interface ChatSpace {
  name: string;
  displayName?: string;
  spaceType?: 'SPACE' | 'GROUP_CHAT' | 'DIRECT_MESSAGE' | 'ROOM' | string;
  singleUserBotDm?: boolean;
  spaceThreadingState?: string;
  spaceDetails?: {
    description?: string;
    guidelines?: string;
  };
  membershipCount?: {
    joinedDirectHumanUserCount?: number;
    joinedGroupCount?: number;
  };
  createTime?: string;
  lastActiveTime?: string;
}

export interface ChatEmojiReactionSummary {
  emoji?: {
    unicode?: string;
    customEmoji?: {
      uid?: string;
      emojiName?: string;
      temporaryImageUri?: string;
    };
  };
  reactionCount?: number;
}

export interface ChatMessage {
  name: string;
  sender?: {
    name?: string;
    displayName?: string;
    type?: string;
  };
  createTime?: string;
  lastUpdateTime?: string;
  text?: string;
  formattedText?: string;
  thread?: {
    name?: string;
  };
  emojiReactionSummaries?: ChatEmojiReactionSummary[];
}

export interface ChatReaction {
  name: string;
  user?: {
    name?: string;
    displayName?: string;
  };
  emoji?: {
    unicode?: string;
  };
}

export interface ChatMembership {
  name: string;
  state?: 'JOINED' | 'INVITED' | 'NOT_A_MEMBER' | string;
  role?: 'ROLE_MEMBER' | 'ROLE_MANAGER' | string;
  createTime?: string;
  member?: {
    name?: string;
    displayName?: string;
    domainId?: string;
    type?: string;
  };
}

export interface ChatSection {
  name: string;
  displayName?: string;
  type?: string;
  sortOrder?: number;
}

export interface ChatCustomEmoji {
  name: string;
  uid?: string;
  emojiName?: string;
  temporaryImageUri?: string;
}

export interface ChatSpaceReadState {
  name?: string;
  lastReadTime?: string;
}

export interface ChatSpaceNotificationSetting {
  name?: string;
  notificationSetting?: 'ALL' | 'MAIN_CONVERSATIONS' | 'FOR_YOU' | 'OFF' | string;
  muteSetting?: 'UNMUTED' | 'MUTED' | string;
}

async function chatRequest<T>(
  accessToken: string,
  endpointPath: string,
  options: RequestInit = {}
): Promise<T> {
  const projectId = getGoogleChatProjectId();
  let response: Response;
  try {
    response = await fetch(`${CHAT_API_BASE}${endpointPath}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network failure contacting Google Chat API.';
    throw new GoogleChatApiError(classifyChatApiError(0, msg, projectId));
  }

  const text = await response.text();
  if (!response.ok) {
    throw new GoogleChatApiError(classifyChatApiError(response.status, text, projectId));
  }

  if (!text) {
    return {} as T;
  }
  return JSON.parse(text) as T;
}

export async function listSpaces(accessToken: string): Promise<ChatSpace[]> {
  const data = await chatRequest<{ spaces?: ChatSpace[] }>(
    accessToken,
    '/spaces?pageSize=100'
  );
  return data.spaces || [];
}

export async function createSpace(
  accessToken: string,
  payload: { displayName: string; description?: string }
): Promise<ChatSpace> {
  return chatRequest<ChatSpace>(accessToken, '/spaces', {
    method: 'POST',
    body: JSON.stringify({
      spaceType: 'SPACE',
      displayName: payload.displayName.trim(),
      ...(payload.description?.trim()
        ? { spaceDetails: { description: payload.description.trim() } }
        : {}),
    }),
  });
}

export async function updateSpace(
  accessToken: string,
  spaceName: string,
  payload: { displayName: string; description: string }
): Promise<ChatSpace> {
  const params = new URLSearchParams({
    updateMask: 'displayName,spaceDetails.description',
  });
  return chatRequest<ChatSpace>(accessToken, `/${spaceName}?${params.toString()}`, {
    method: 'PATCH',
    body: JSON.stringify({
      displayName: payload.displayName.trim(),
      spaceDetails: {
        description: payload.description.trim(),
      },
    }),
  });
}

export async function deleteSpace(accessToken: string, spaceName: string): Promise<void> {
  await chatRequest<Record<string, never>>(accessToken, `/${spaceName}`, {
    method: 'DELETE',
  });
}

export async function listMessages(
  accessToken: string,
  spaceName: string,
  pageSize = 50
): Promise<ChatMessage[]> {
  const params = new URLSearchParams({
    pageSize: String(pageSize),
    orderBy: 'createTime desc',
  });
  const data = await chatRequest<{ messages?: ChatMessage[] }>(
    accessToken,
    `/${spaceName}/messages?${params.toString()}`
  );
  return (data.messages || []).slice().reverse();
}

export async function sendMessage(
  accessToken: string,
  spaceName: string,
  text: string,
  threadName?: string
): Promise<ChatMessage> {
  const body: Record<string, unknown> = { text: text.trim() };
  let query = '';
  if (threadName) {
    body.thread = { name: threadName };
    query = '?messageReplyOption=REPLY_MESSAGE_FALLBACK_TO_NEW_THREAD';
  }
  return chatRequest<ChatMessage>(accessToken, `/${spaceName}/messages${query}`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function deleteMessage(accessToken: string, messageName: string): Promise<void> {
  await chatRequest<Record<string, never>>(accessToken, `/${messageName}`, {
    method: 'DELETE',
  });
}

export async function listReactions(
  accessToken: string,
  messageName: string
): Promise<ChatReaction[]> {
  const data = await chatRequest<{ reactions?: ChatReaction[] }>(
    accessToken,
    `/${messageName}/reactions?pageSize=50`
  );
  return data.reactions || [];
}

export async function createReaction(
  accessToken: string,
  messageName: string,
  unicodeEmoji: string
): Promise<ChatReaction> {
  return chatRequest<ChatReaction>(accessToken, `/${messageName}/reactions`, {
    method: 'POST',
    body: JSON.stringify({
      emoji: { unicode: unicodeEmoji },
    }),
  });
}

export async function deleteReaction(accessToken: string, reactionName: string): Promise<void> {
  await chatRequest<Record<string, never>>(accessToken, `/${reactionName}`, {
    method: 'DELETE',
  });
}

export async function listMembers(
  accessToken: string,
  spaceName: string
): Promise<ChatMembership[]> {
  const data = await chatRequest<{ memberships?: ChatMembership[] }>(
    accessToken,
    `/${spaceName}/members?pageSize=100`
  );
  return data.memberships || [];
}

export async function addMember(
  accessToken: string,
  spaceName: string,
  memberResourceName: string,
  role: 'ROLE_MEMBER' | 'ROLE_MANAGER' = 'ROLE_MEMBER'
): Promise<ChatMembership> {
  return chatRequest<ChatMembership>(accessToken, `/${spaceName}/members`, {
    method: 'POST',
    body: JSON.stringify({
      role,
      member: {
        name: memberResourceName,
        type: 'HUMAN',
      },
    }),
  });
}

export async function removeMember(accessToken: string, membershipName: string): Promise<void> {
  await chatRequest<Record<string, never>>(accessToken, `/${membershipName}`, {
    method: 'DELETE',
  });
}

export async function getSpaceReadState(
  accessToken: string,
  spaceName: string
): Promise<ChatSpaceReadState> {
  return chatRequest<ChatSpaceReadState>(
    accessToken,
    `/users/me/${spaceName}/spaceReadState`
  );
}

export async function updateSpaceReadState(
  accessToken: string,
  spaceName: string,
  lastReadTimeIso: string
): Promise<ChatSpaceReadState> {
  return chatRequest<ChatSpaceReadState>(
    accessToken,
    `/users/me/${spaceName}/spaceReadState?updateMask=lastReadTime`,
    {
      method: 'PATCH',
      body: JSON.stringify({ lastReadTime: lastReadTimeIso }),
    }
  );
}

export async function listUserSections(accessToken: string): Promise<ChatSection[]> {
  const data = await chatRequest<{ sections?: ChatSection[] }>(
    accessToken,
    '/users/me/sections?pageSize=50'
  );
  return data.sections || [];
}

export async function createUserSection(
  accessToken: string,
  displayName: string
): Promise<ChatSection> {
  return chatRequest<ChatSection>(accessToken, '/users/me/sections', {
    method: 'POST',
    body: JSON.stringify({
      displayName: displayName.trim(),
      type: 'CUSTOM_SECTION',
    }),
  });
}

export async function listCustomEmojis(accessToken: string): Promise<ChatCustomEmoji[]> {
  const data = await chatRequest<{ customEmojis?: ChatCustomEmoji[] }>(
    accessToken,
    '/customEmojis?pageSize=50'
  );
  return data.customEmojis || [];
}

export async function getSpaceNotificationSetting(
  accessToken: string,
  spaceName: string
): Promise<ChatSpaceNotificationSetting> {
  return chatRequest<ChatSpaceNotificationSetting>(
    accessToken,
    `/users/me/${spaceName}/spaceNotificationSetting`
  );
}

export async function updateSpaceNotificationSetting(
  accessToken: string,
  spaceName: string,
  payload: {
    muteSetting: 'UNMUTED' | 'MUTED';
    notificationSetting: 'ALL' | 'MAIN_CONVERSATIONS' | 'FOR_YOU' | 'OFF';
  }
): Promise<ChatSpaceNotificationSetting> {
  return chatRequest<ChatSpaceNotificationSetting>(
    accessToken,
    `/users/me/${spaceName}/spaceNotificationSetting?updateMask=muteSetting,notificationSetting`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}
