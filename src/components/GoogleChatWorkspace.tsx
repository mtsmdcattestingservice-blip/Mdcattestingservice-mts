import React, { useState, useEffect, useCallback, useMemo } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  Edit3,
  ExternalLink,
  FolderPlus,
  Hash,
  Loader2,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Reply,
  Search,
  Send,
  Smile,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  clearGoogleChatAccessToken,
  getGoogleChatAccessToken,
  getGoogleChatProjectId,
  initGoogleChatAuth,
  signInWithGoogleChat,
  signOutGoogleChat,
} from '../services/googleChatAuth';
import {
  addMember,
  createReaction,
  createSpace,
  createUserSection,
  deleteMessage,
  deleteReaction,
  deleteSpace,
  getSpaceNotificationSetting,
  getSpaceReadState,
  GoogleChatApiError,
  listCustomEmojis,
  listMembers,
  listMessages,
  listReactions,
  listSpaces,
  listUserSections,
  removeMember,
  sendMessage,
  updateSpace,
  updateSpaceNotificationSetting,
  updateSpaceReadState,
  type ChatCustomEmoji,
  type ChatMembership,
  type ChatMessage,
  type ChatSection,
  type ChatSpace,
  type ChatSpaceNotificationSetting,
  type ChatSpaceReadState,
} from '../services/googleChatApi';
import {
  buildChatConsoleConfigUrl,
  buildConfirmationSpec,
  extractResourceId,
  formatChatTimestamp,
  formatSpaceTypeLabel,
  formatStudentSafeChatError,
  formatStudyShareTemplate,
  validateMemberTarget,
  validateMessageInput,
  validateNewSpaceInput,
  type ChatMutationAction,
  type ClassifiedChatError,
} from '../utils/googleChatHelpers';

interface GoogleChatWorkspaceProps {
  mode: 'student' | 'admin';
  userDisplayName: string;
  userIdentifier: string;
  themeVariant?: 'adaptive' | 'dark';
}

const QUICK_EMOJIS = ['👍', '✅', '🎯', '🔥', '💡'];

export const GoogleChatWorkspace: React.FC<GoogleChatWorkspaceProps> = ({
  mode,
  userDisplayName,
  userIdentifier,
  themeVariant = 'adaptive',
}) => {
  const projectId = getGoogleChatProjectId();
  const consoleConfigUrl = buildChatConsoleConfigUrl(projectId);
  const isDarkSurface = themeVariant === 'dark';

  // Auth state (strictly in-memory access token)
  const [needsAuth, setNeedsAuth] = useState(true);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(() => getGoogleChatAccessToken());
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // API & data state
  const [spaces, setSpaces] = useState<ChatSpace[]>([]);
  const [sections, setSections] = useState<ChatSection[]>([]);
  const [customEmojis, setCustomEmojis] = useState<ChatCustomEmoji[]>([]);
  const [selectedSpaceName, setSelectedSpaceName] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [members, setMembers] = useState<ChatMembership[]>([]);
  const [readState, setReadState] = useState<ChatSpaceReadState | null>(null);
  const [notifSetting, setNotifSetting] = useState<ChatSpaceNotificationSetting | null>(null);

  // Loading & UI state
  const [loadingSpaces, setLoadingSpaces] = useState(false);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [apiError, setApiError] = useState<ClassifiedChatError | null>(null);
  const [actionNotice, setActionNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [spaceQuery, setSpaceQuery] = useState('');
  const [rightDrawer, setRightDrawer] = useState<'none' | 'members' | 'settings' | 'emojis'>('none');

  // Forms
  const [composerText, setComposerText] = useState('');
  const [replyThreadName, setReplyThreadName] = useState<string | null>(null);
  const [showCreateSpace, setShowCreateSpace] = useState(false);
  const [newSpaceName, setNewSpaceName] = useState('');
  const [newSpaceDesc, setNewSpaceDesc] = useState('');
  const [showEditSpace, setShowEditSpace] = useState(false);
  const [editSpaceName, setEditSpaceName] = useState('');
  const [editSpaceDesc, setEditSpaceDesc] = useState('');
  const [newMemberInput, setNewMemberInput] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<'ROLE_MEMBER' | 'ROLE_MANAGER'>('ROLE_MEMBER');
  const [showCreateSection, setShowCreateSection] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');
  const [draftMuteSetting, setDraftMuteSetting] = useState<'UNMUTED' | 'MUTED'>('UNMUTED');
  const [draftNotifSetting, setDraftNotifSetting] = useState<'ALL' | 'MAIN_CONVERSATIONS' | 'FOR_YOU' | 'OFF'>('ALL');
  const [formValidationError, setFormValidationError] = useState<string | null>(null);

  // Mandatory explicit confirmation modal state
  const [pendingAction, setPendingAction] = useState<ChatMutationAction | null>(null);
  const [executingMutation, setExecutingMutation] = useState(false);

  const selectedSpace = useMemo(
    () => spaces.find((s) => s.name === selectedSpaceName) || null,
    [spaces, selectedSpaceName]
  );

  const filteredSpaces = useMemo(() => {
    const q = spaceQuery.trim().toLowerCase();
    if (!q) return spaces;
    return spaces.filter((sp) => {
      const name = (sp.displayName || sp.name).toLowerCase();
      const desc = (sp.spaceDetails?.description || '').toLowerCase();
      return name.includes(q) || desc.includes(q);
    });
  }, [spaces, spaceQuery]);

  const handleApiError = useCallback((err: unknown) => {
    if (err instanceof GoogleChatApiError) {
      setApiError(err.classified);
      if (err.classified.requiresReauth) {
        clearGoogleChatAccessToken();
        setAccessToken(null);
        setNeedsAuth(true);
      }
      return;
    }
    const msg = err instanceof Error ? err.message : 'Unexpected Google Chat error.';
    setActionNotice({ kind: 'error', text: msg });
  }, []);

  const loadWorkspaceData = useCallback(
    async (token: string) => {
      setLoadingSpaces(true);
      setApiError(null);
      try {
        const fetchedSpaces = await listSpaces(token);
        setSpaces(fetchedSpaces);
        if (fetchedSpaces.length > 0) {
          setSelectedSpaceName((prev) =>
            prev && fetchedSpaces.some((s) => s.name === prev) ? prev : fetchedSpaces[0].name
          );
        } else {
          setSelectedSpaceName(null);
          setMessages([]);
          setMembers([]);
        }

        // Auxiliary Workspace endpoints (sections & custom emojis) are loaded opportunistically
        listUserSections(token)
          .then(setSections)
          .catch(() => {
            // Sections may be unavailable on some Workspace tiers
          });
        listCustomEmojis(token)
          .then(setCustomEmojis)
          .catch(() => {
            // Custom emojis may be restricted by org policy
          });
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoadingSpaces(false);
      }
    },
    [handleApiError]
  );

  const loadSpaceDetails = useCallback(
    async (token: string, spaceName: string) => {
      setLoadingConversation(true);
      setApiError(null);
      try {
        const [msgs, mbrs] = await Promise.all([
          listMessages(token, spaceName, 50),
          listMembers(token, spaceName).catch(() => [] as ChatMembership[]),
        ]);
        setMessages(msgs);
        setMembers(mbrs);

        getSpaceReadState(token, spaceName)
          .then(setReadState)
          .catch(() => setReadState(null));
        getSpaceNotificationSetting(token, spaceName)
          .then((setting) => {
            setNotifSetting(setting);
            if (setting.muteSetting === 'MUTED' || setting.muteSetting === 'UNMUTED') {
              setDraftMuteSetting(setting.muteSetting);
            }
            if (
              setting.notificationSetting === 'ALL' ||
              setting.notificationSetting === 'MAIN_CONVERSATIONS' ||
              setting.notificationSetting === 'FOR_YOU' ||
              setting.notificationSetting === 'OFF'
            ) {
              setDraftNotifSetting(setting.notificationSetting);
            }
          })
          .catch(() => setNotifSetting(null));
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoadingConversation(false);
      }
    },
    [handleApiError]
  );

  useEffect(() => {
    const unsubscribe = initGoogleChatAuth(
      (user, token) => {
        setGoogleUser(user);
        setAccessToken(token);
        setNeedsAuth(false);
        loadWorkspaceData(token);
      },
      () => {
        setGoogleUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
      }
    );
    return unsubscribe;
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (accessToken && selectedSpaceName) {
      loadSpaceDetails(accessToken, selectedSpaceName);
    }
  }, [accessToken, selectedSpaceName, loadSpaceDetails]);

  useEffect(() => {
    if (!pendingAction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !executingMutation) {
        setPendingAction(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingAction, executingMutation]);

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    setApiError(null);
    try {
      const session = await signInWithGoogleChat();
      setGoogleUser(session.user);
      setAccessToken(session.accessToken);
      setNeedsAuth(false);
      await loadWorkspaceData(session.accessToken);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked by the browser.';
      setAuthError(msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogleChat();
    setGoogleUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
    setSpaces([]);
    setMessages([]);
    setMembers([]);
    setSections([]);
    setCustomEmojis([]);
    setSelectedSpaceName(null);
    setApiError(null);
    setActionNotice(null);
  };

  const requestSendMessage = () => {
    setFormValidationError(null);
    if (!selectedSpace) return;
    const validation = validateMessageInput(composerText);
    if (!validation.valid) {
      setFormValidationError(validation.error || 'Enter a message.');
      return;
    }
    setPendingAction({
      type: 'SEND_MESSAGE',
      spaceName: selectedSpace.name,
      spaceDisplayName: selectedSpace.displayName || selectedSpace.name,
      text: composerText.trim(),
      threadName: replyThreadName || undefined,
    });
  };

  const requestCreateSpace = (e: React.FormEvent) => {
    e.preventDefault();
    setFormValidationError(null);
    const validation = validateNewSpaceInput({
      displayName: newSpaceName,
      description: newSpaceDesc,
    });
    if (!validation.valid) {
      setFormValidationError(validation.error || 'Invalid space details.');
      return;
    }
    setPendingAction({
      type: 'CREATE_SPACE',
      displayName: newSpaceName.trim(),
      description: newSpaceDesc.trim(),
    });
  };

  const requestUpdateSpace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSpace) return;
    setFormValidationError(null);
    const validation = validateNewSpaceInput({
      displayName: editSpaceName,
      description: editSpaceDesc,
    });
    if (!validation.valid) {
      setFormValidationError(validation.error || 'Invalid space details.');
      return;
    }
    setPendingAction({
      type: 'UPDATE_SPACE',
      spaceName: selectedSpace.name,
      currentDisplayName: selectedSpace.displayName || selectedSpace.name,
      displayName: editSpaceName.trim(),
      description: editSpaceDesc.trim(),
    });
  };

  const requestAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSpace) return;
    setFormValidationError(null);
    const validation = validateMemberTarget(newMemberInput);
    if (!validation.valid) {
      setFormValidationError(validation.error || 'Enter a valid member email.');
      return;
    }
    setPendingAction({
      type: 'ADD_MEMBER',
      spaceName: selectedSpace.name,
      spaceDisplayName: selectedSpace.displayName || selectedSpace.name,
      memberTarget: validation.normalized,
      role: newMemberRole,
    });
  };

  const requestCreateSection = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSectionName.trim();
    if (trimmed.length < 2) {
      setFormValidationError('Section name must be at least 2 characters.');
      return;
    }
    setFormValidationError(null);
    setPendingAction({
      type: 'CREATE_SECTION',
      displayName: trimmed,
    });
  };

  const handleToggleExistingReaction = async (message: ChatMessage, unicodeEmoji: string) => {
    if (!accessToken || !selectedSpace) return;
    try {
      const reactions = await listReactions(accessToken, message.name);
      const mine = reactions.find((r) => r.emoji?.unicode === unicodeEmoji);
      if (mine) {
        setPendingAction({
          type: 'REMOVE_REACTION',
          reactionName: mine.name,
          spaceDisplayName: selectedSpace.displayName || selectedSpace.name,
          unicodeEmoji,
        });
        return;
      }
    } catch {
      // Fall back to adding reaction with confirmation
    }
    setPendingAction({
      type: 'ADD_REACTION',
      messageName: message.name,
      spaceDisplayName: selectedSpace.displayName || selectedSpace.name,
      unicodeEmoji,
      messagePreview: message.text || '',
    });
  };

  const executeConfirmedAction = async () => {
    if (!pendingAction) return;
    const token = getGoogleChatAccessToken();
    if (!token) {
      setPendingAction(null);
      setNeedsAuth(true);
      setActionNotice({ kind: 'error', text: 'Your Google session expired. Sign in with Google again.' });
      return;
    }

    setExecutingMutation(true);
    setActionNotice(null);
    try {
      switch (pendingAction.type) {
        case 'SEND_MESSAGE': {
          await sendMessage(
            token,
            pendingAction.spaceName,
            pendingAction.text,
            pendingAction.threadName
          );
          setComposerText('');
          setReplyThreadName(null);
          await loadSpaceDetails(token, pendingAction.spaceName);
          setActionNotice({ kind: 'success', text: `Message sent to ${pendingAction.spaceDisplayName}.` });
          break;
        }
        case 'DELETE_MESSAGE': {
          await deleteMessage(token, pendingAction.messageName);
          if (selectedSpaceName) {
            await loadSpaceDetails(token, selectedSpaceName);
          }
          setActionNotice({ kind: 'success', text: 'Message deleted from Google Chat.' });
          break;
        }
        case 'CREATE_SPACE': {
          const created = await createSpace(token, {
            displayName: pendingAction.displayName,
            description: pendingAction.description,
          });
          setShowCreateSpace(false);
          setNewSpaceName('');
          setNewSpaceDesc('');
          await loadWorkspaceData(token);
          if (created.name) setSelectedSpaceName(created.name);
          setActionNotice({ kind: 'success', text: `Created Google Chat space "${pendingAction.displayName}".` });
          break;
        }
        case 'UPDATE_SPACE': {
          await updateSpace(token, pendingAction.spaceName, {
            displayName: pendingAction.displayName,
            description: pendingAction.description,
          });
          setShowEditSpace(false);
          await loadWorkspaceData(token);
          setActionNotice({ kind: 'success', text: `Updated space "${pendingAction.displayName}".` });
          break;
        }
        case 'DELETE_SPACE': {
          await deleteSpace(token, pendingAction.spaceName);
          setSelectedSpaceName(null);
          setMessages([]);
          setMembers([]);
          await loadWorkspaceData(token);
          setActionNotice({ kind: 'success', text: `Deleted space "${pendingAction.spaceDisplayName}".` });
          break;
        }
        case 'ADD_MEMBER': {
          await addMember(
            token,
            pendingAction.spaceName,
            pendingAction.memberTarget,
            pendingAction.role
          );
          setNewMemberInput('');
          await loadSpaceDetails(token, pendingAction.spaceName);
          setActionNotice({
            kind: 'success',
            text: `Added ${pendingAction.memberTarget.replace(/^users\//, '')} to ${pendingAction.spaceDisplayName}.`,
          });
          break;
        }
        case 'REMOVE_MEMBER': {
          await removeMember(token, pendingAction.membershipName);
          if (selectedSpaceName) {
            await loadSpaceDetails(token, selectedSpaceName);
          }
          setActionNotice({ kind: 'success', text: `Removed ${pendingAction.memberLabel} from space.` });
          break;
        }
        case 'ADD_REACTION': {
          await createReaction(token, pendingAction.messageName, pendingAction.unicodeEmoji);
          if (selectedSpaceName) {
            await loadSpaceDetails(token, selectedSpaceName);
          }
          setActionNotice({ kind: 'success', text: `Added ${pendingAction.unicodeEmoji} reaction.` });
          break;
        }
        case 'REMOVE_REACTION': {
          await deleteReaction(token, pendingAction.reactionName);
          if (selectedSpaceName) {
            await loadSpaceDetails(token, selectedSpaceName);
          }
          setActionNotice({ kind: 'success', text: `Removed ${pendingAction.unicodeEmoji} reaction.` });
          break;
        }
        case 'UPDATE_READ_STATE': {
          const updated = await updateSpaceReadState(
            token,
            pendingAction.spaceName,
            new Date().toISOString()
          );
          setReadState(updated);
          setActionNotice({ kind: 'success', text: `Marked "${pendingAction.spaceDisplayName}" as read.` });
          break;
        }
        case 'CREATE_SECTION': {
          await createUserSection(token, pendingAction.displayName);
          setShowCreateSection(false);
          setNewSectionName('');
          const updatedSections = await listUserSections(token);
          setSections(updatedSections);
          setActionNotice({ kind: 'success', text: `Created section "${pendingAction.displayName}".` });
          break;
        }
        case 'UPDATE_SPACE_SETTINGS': {
          const updated = await updateSpaceNotificationSetting(token, pendingAction.spaceName, {
            muteSetting: pendingAction.muteSetting,
            notificationSetting: pendingAction.notificationSetting,
          });
          setNotifSetting(updated);
          setActionNotice({ kind: 'success', text: 'Updated Google Chat notification settings.' });
          break;
        }
      }
      setPendingAction(null);
    } catch (err) {
      setPendingAction(null);
      handleApiError(err);
    } finally {
      setExecutingMutation(false);
    }
  };

  const confirmationSpec = pendingAction ? buildConfirmationSpec(pendingAction) : null;

  const surfaceCard = isDarkSurface
    ? 'bg-[#101B33] border border-slate-800 text-slate-100'
    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100';
  const subtleSurface = isDarkSurface
    ? 'bg-[#0B1324] border border-slate-800'
    : 'bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800';
  const mutedText = isDarkSurface ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400';
  const inputClass = isDarkSurface
    ? 'w-full px-3 py-2 rounded-lg bg-[#0B1324] border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-500'
    : 'w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-teal-500';

  const renderGoogleSignInButton = (label = 'Sign in with Google') => (
    <button
      type="button"
      onClick={handleGoogleSignIn}
      disabled={isLoggingIn}
      className="gsi-material-button"
      data-testid="google-chat-signin-btn"
    >
      <div className="gsi-material-button-state" />
      <div className="gsi-material-button-content-wrapper">
        <div className="gsi-material-button-icon" aria-hidden="true">
          <svg
            version="1.1"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 48 48"
            style={{ display: 'block' }}
          >
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
            <path fill="none" d="M0 0h48v48H0z" />
          </svg>
        </div>
        <span className="gsi-material-button-contents">
          {isLoggingIn ? 'Connecting Google Chat...' : label}
        </span>
        <span className="hidden">{label}</span>
      </div>
    </button>
  );

  // Unauthenticated / Connect Google Chat view
  if (needsAuth || !accessToken) {
    return (
      <section className="space-y-6" aria-label="Google Chat Workspace">
        <div className={`${surfaceCard} rounded-xl p-6 md:p-8 space-y-6`}>
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
            <div className="space-y-1.5">
              <div className={`text-xs font-medium uppercase tracking-wider ${mutedText}`}>
                MTS MDCAT Mastery · Google Workspace Integration
              </div>
              <h1 className="font-display text-2xl font-bold">
                Google Chat Study &amp; Cohort Messaging
              </h1>
              <p className={`text-sm max-w-2xl leading-relaxed ${mutedText}`}>
                Connect your Google Workspace account to browse Google Chat spaces, coordinate MDCAT
                study groups, send messages and reactions, manage space members, and sync read
                states directly inside MTS. Every send, update, or delete action requires explicit
                confirmation before executing.
              </p>
            </div>
            <div className="shrink-0 pt-1">{renderGoogleSignInButton()}</div>
          </div>

          {authError && (
            <div
              role="alert"
              className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-800 dark:text-red-200 flex items-start gap-3"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Google Sign-In Error</div>
                <p className="text-xs mt-0.5">{authError}</p>
              </div>
            </div>
          )}

          {apiError && (() => {
            const safeErr = formatStudentSafeChatError(apiError, mode);
            return (
              <div
                role="alert"
                className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-sm text-amber-900 dark:text-amber-200 space-y-1.5"
              >
                <div className="font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  {safeErr.title}
                </div>
                <p className="text-xs leading-relaxed">{safeErr.message}</p>
                {mode === 'admin' && apiError.consoleUrl && (
                  <a
                    href={apiError.consoleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold underline hover:opacity-80"
                  >
                    Open Google Chat API Configuration in Cloud Console
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            );
          })()}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className={`${subtleSurface} rounded-lg p-4 space-y-1.5`}>
              <div className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                Spaces &amp; Cohort Channels
              </div>
              <p className={`text-xs leading-relaxed ${mutedText}`}>
                List, search, create, rename, and organize Google Chat spaces and custom sidebar
                sections for Biology, Chemistry, Physics, English, and Logical Reasoning cohorts.
              </p>
            </div>
            <div className={`${subtleSurface} rounded-lg p-4 space-y-1.5`}>
              <div className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                Real-Time Messages &amp; Reactions
              </div>
              <p className={`text-xs leading-relaxed ${mutedText}`}>
                Read live conversation history, reply in threads, share MTS study discussion
                templates, add emoji reactions, and update space read timestamps.
              </p>
            </div>
            <div className={`${subtleSurface} rounded-lg p-4 space-y-1.5`}>
              <div className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                Memberships &amp; Safety Controls
              </div>
              <p className={`text-xs leading-relaxed ${mutedText}`}>
                Manage space rosters and personal notification settings with in-memory session
                tokens and mandatory confirmation prompts before any change is sent to Google Chat.
              </p>
            </div>
          </div>

          <div className={`${subtleSurface} rounded-lg p-4 space-y-2`}>
            <div className="text-xs font-semibold">Google Chat Requirements Before Connecting</div>
            <ol className={`text-xs space-y-1.5 list-decimal pl-4 leading-relaxed ${mutedText}`}>
              <li>
                <strong>Business or Enterprise Google Workspace Account:</strong> Calling the
                Google Chat API with user authentication requires a Google Workspace account with
                Google Chat enabled. Personal <code className="font-mono-tabular">@gmail.com</code>{' '}
                accounts are not supported by Google Chat API.
              </li>
              <li>
                <strong>One-Time Cloud Console Chat App Setup:</strong> Configure the Chat app
                name, avatar URL, and description in Google Cloud project{' '}
                <code className="font-mono-tabular">{projectId}</code>:{' '}
                <a
                  href={consoleConfigUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-teal-600 dark:text-teal-400 underline inline-flex items-center gap-1 font-medium"
                >
                  Google Chat API Configuration
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>
            </ol>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4" aria-label="Google Chat Workspace">
      {/* Top Workspace Control Bar */}
      <div className={`${surfaceCard} rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4`}>
        <div className="flex items-center gap-3 min-w-0">
          {googleUser?.photoURL ? (
            <img
              src={googleUser.photoURL}
              alt={googleUser.displayName || 'Google Workspace user'}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-slate-300 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-teal-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
              {(googleUser?.displayName || googleUser?.email || 'GC').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-base font-bold truncate">Google Chat Workspace</h1>
            <div className={`text-xs truncate ${mutedText}`}>
              {googleUser?.email || 'Connected Google Account'} ·{' '}
              <span className="font-mono-tabular">{spaces.length} spaces</span> · Project{' '}
              <span className="font-mono-tabular">{projectId}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadWorkspaceData(accessToken)}
            disabled={loadingSpaces}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingSpaces ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setShowCreateSpace((prev) => !prev);
              setFormValidationError(null);
            }}
            className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            New Space
          </button>
          <button
            type="button"
            onClick={() => setRightDrawer((prev) => (prev === 'emojis' ? 'none' : 'emojis'))}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Smile className="w-3.5 h-3.5" />
            Custom Emojis
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            Disconnect
          </button>
        </div>
      </div>

      {/* API Error Banner */}
      {apiError && (() => {
        const safeErr = formatStudentSafeChatError(apiError, mode);
        return (
          <div
            role="alert"
            className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-5 py-4 text-sm text-amber-950 dark:text-amber-100 space-y-2"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div className="space-y-1">
                  <div className="font-semibold">{safeErr.title}</div>
                  <p className="text-xs leading-relaxed">{safeErr.message}</p>
                  {mode === 'admin' && apiError.kind === 'CHAT_APP_NOT_CONFIGURED' && apiError.consoleUrl && (
                    <div className="pt-1 space-y-1">
                      <p className="text-xs">
                        Complete the one-time Chat app setup (App name, Avatar URL, Description) in
                        Google Cloud Console, then click Refresh.
                      </p>
                      <a
                        href={apiError.consoleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300 underline"
                      >
                        Configure Google Chat App in Cloud Console ({projectId})
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                  {mode === 'admin' && apiError.kind === 'FORBIDDEN_WORKSPACE' && (
                    <p className="text-xs">
                      Note: Google Chat API requires a Business or Enterprise Google Workspace
                      account. Consumer @gmail.com accounts cannot access Chat API endpoints.
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setApiError(null)}
                aria-label="Dismiss error"
                className="p-1 rounded hover:bg-amber-200/50 dark:hover:bg-amber-900/50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* Action Feedback Banner */}
      {actionNotice && (
        <div
          role="status"
          className={`rounded-lg px-4 py-2.5 text-xs flex items-center justify-between gap-3 border ${
            actionNotice.kind === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
          }`}
        >
          <span>{actionNotice.text}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            aria-label="Dismiss notice"
            className="p-0.5 hover:opacity-75"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Create New Space Drawer/Form */}
      {showCreateSpace && (
        <form onSubmit={requestCreateSpace} className={`${surfaceCard} rounded-xl p-5 space-y-4`}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Create New Google Chat Space</h2>
            <button
              type="button"
              onClick={() => setShowCreateSpace(false)}
              className={`text-xs ${mutedText} hover:underline`}
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="gc-new-space-name" className="text-xs font-medium">
                Space Name
              </label>
              <input
                id="gc-new-space-name"
                type="text"
                value={newSpaceName}
                onChange={(e) => setNewSpaceName(e.target.value)}
                placeholder="e.g., MTS Biology 2026 Cohort"
                className={inputClass}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="gc-new-space-desc" className="text-xs font-medium">
                Description (optional, max 150 chars)
              </label>
              <input
                id="gc-new-space-desc"
                type="text"
                value={newSpaceDesc}
                onChange={(e) => setNewSpaceDesc(e.target.value)}
                placeholder="PM&DC 2026 chapter discussions & FLP review"
                className={inputClass}
              />
            </div>
          </div>
          {formValidationError && (
            <p className="text-xs text-red-600 dark:text-red-400">{formValidationError}</p>
          )}
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              Review &amp; Create Space
            </button>
          </div>
        </form>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Sidebar: Spaces & Custom Sections */}
        <aside className={`lg:col-span-4 xl:col-span-3 ${surfaceCard} rounded-xl overflow-hidden`}>
          <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="relative">
              <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`} />
              <input
                type="text"
                value={spaceQuery}
                onChange={(e) => setSpaceQuery(e.target.value)}
                placeholder="Filter Google Chat spaces..."
                aria-label="Filter Google Chat spaces"
                className={`${inputClass} pl-8 py-1.5 text-xs`}
              />
            </div>
          </div>

          <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
            {loadingSpaces ? (
              <div className="p-6 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading Google Chat spaces...
              </div>
            ) : filteredSpaces.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className={`text-xs ${mutedText}`}>
                  {spaces.length === 0
                    ? 'No Google Chat spaces returned for this account yet.'
                    : 'No spaces match your search filter.'}
                </p>
                {spaces.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setShowCreateSpace(true)}
                    className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
                  >
                    Create your first space
                  </button>
                )}
              </div>
            ) : (
              filteredSpaces.map((sp) => {
                const active = sp.name === selectedSpaceName;
                const memberCount = sp.membershipCount?.joinedDirectHumanUserCount;
                return (
                  <button
                    key={sp.name}
                    type="button"
                    onClick={() => {
                      setSelectedSpaceName(sp.name);
                      setShowEditSpace(false);
                      setReplyThreadName(null);
                    }}
                    className={`w-full text-left px-4 py-3 transition-colors ${
                      active
                        ? isDarkSurface
                          ? 'bg-teal-950/60 text-white'
                          : 'bg-teal-50 dark:bg-teal-950/50 text-teal-950 dark:text-white'
                        : isDarkSurface
                          ? 'hover:bg-slate-800/60'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Hash className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                      <span className="text-xs font-semibold truncate">
                        {sp.displayName || `Direct / ${extractResourceId(sp.name)}`}
                      </span>
                    </div>
                    <div className={`text-[11px] mt-1 font-mono-tabular truncate ${mutedText}`}>
                      {formatSpaceTypeLabel(sp.spaceType)}
                      {typeof memberCount === 'number' ? ` · ${memberCount} members` : ''}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* User Sections */}
          <div className="border-t border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-semibold uppercase tracking-wider ${mutedText}`}>
                Sidebar Sections ({sections.length})
              </span>
              <button
                type="button"
                onClick={() => setShowCreateSection((prev) => !prev)}
                className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 inline-flex items-center gap-1 hover:underline"
              >
                <FolderPlus className="w-3 h-3" />
                Add
              </button>
            </div>
            {showCreateSection && (
              <form onSubmit={requestCreateSection} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newSectionName}
                  onChange={(e) => setNewSectionName(e.target.value)}
                  placeholder="Section name"
                  className={`${inputClass} py-1 text-xs`}
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 rounded-lg bg-teal-600 text-white text-[11px] font-semibold whitespace-nowrap"
                >
                  Save
                </button>
              </form>
            )}
            {sections.length > 0 ? (
              <ul className="space-y-1">
                {sections.map((sec) => (
                  <li key={sec.name} className={`text-xs truncate ${mutedText}`}>
                    · {sec.displayName || sec.type || extractResourceId(sec.name)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className={`text-[11px] ${mutedText}`}>No custom sidebar sections loaded.</p>
            )}
          </div>
        </aside>

        {/* Center Conversation Viewport */}
        <div
          className={`${
            rightDrawer !== 'none' ? 'lg:col-span-5 xl:col-span-6' : 'lg:col-span-8 xl:col-span-9'
          } ${surfaceCard} rounded-xl flex flex-col min-h-[540px]`}
        >
          {!selectedSpace ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
              <MessageSquare className={`w-8 h-8 ${mutedText}`} />
              <div className="text-sm font-semibold">Select a Google Chat Space</div>
              <p className={`text-xs max-w-md ${mutedText}`}>
                Choose a space from the left sidebar to read live messages, manage reactions, or
                post study updates.
              </p>
            </div>
          ) : (
            <>
              {/* Active Space Header */}
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">
                    {selectedSpace.displayName || `Space ${extractResourceId(selectedSpace.name)}`}
                  </div>
                  <div className={`text-xs mt-0.5 truncate ${mutedText}`}>
                    {formatSpaceTypeLabel(selectedSpace.spaceType)}
                    {selectedSpace.spaceDetails?.description
                      ? ` · ${selectedSpace.spaceDetails.description}`
                      : ''}
                    {readState?.lastReadTime
                      ? ` · Read ${formatChatTimestamp(readState.lastReadTime)}`
                      : ''}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAction({
                        type: 'UPDATE_READ_STATE',
                        spaceName: selectedSpace.name,
                        spaceDisplayName: selectedSpace.displayName || selectedSpace.name,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs inline-flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                    title="Mark space as read"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mark Read
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditSpaceName(selectedSpace.displayName || '');
                      setEditSpaceDesc(selectedSpace.spaceDetails?.description || '');
                      setShowEditSpace((prev) => !prev);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs inline-flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRightDrawer((prev) => (prev === 'members' ? 'none' : 'members'))
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs inline-flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Users className="w-3.5 h-3.5" />
                    Members ({members.length})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRightDrawer((prev) => (prev === 'settings' ? 'none' : 'settings'))
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs inline-flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    Alerts
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAction({
                        type: 'DELETE_SPACE',
                        spaceName: selectedSpace.name,
                        spaceDisplayName: selectedSpace.displayName || selectedSpace.name,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-red-300 dark:border-red-900 text-red-600 dark:text-red-400 text-xs inline-flex items-center gap-1 hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>

              {/* Inline Space Edit Form */}
              {showEditSpace && (
                <form
                  onSubmit={requestUpdateSpace}
                  className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-3"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={editSpaceName}
                      onChange={(e) => setEditSpaceName(e.target.value)}
                      placeholder="Space display name"
                      className={inputClass}
                    />
                    <input
                      type="text"
                      value={editSpaceDesc}
                      onChange={(e) => setEditSpaceDesc(e.target.value)}
                      placeholder="Space description"
                      className={inputClass}
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowEditSpace(false)}
                      className={`px-3 py-1.5 text-xs ${mutedText}`}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold"
                    >
                      Review &amp; Save Changes
                    </button>
                  </div>
                </form>
              )}

              {/* Message Feed */}
              <div className="flex-1 p-5 overflow-y-auto space-y-4 max-h-[420px]">
                {loadingConversation ? (
                  <div className="py-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Loading messages...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-12 text-center space-y-1.5">
                    <div className="text-xs font-semibold">No messages in this space yet</div>
                    <p className={`text-xs ${mutedText}`}>
                      Compose a message below to start the conversation.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <article
                      key={msg.name}
                      className={`${subtleSurface} rounded-lg p-3.5 space-y-2`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-semibold truncate">
                          {msg.sender?.displayName || extractResourceId(msg.sender?.name) || 'Workspace Member'}
                          <span className={`ml-2 font-normal font-mono-tabular ${mutedText}`}>
                            {formatChatTimestamp(msg.createTime)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {msg.thread?.name && (
                            <button
                              type="button"
                              onClick={() => setReplyThreadName(msg.thread!.name!)}
                              className={`p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 ${mutedText}`}
                              title="Reply in thread"
                              aria-label="Reply in thread"
                            >
                              <Reply className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setPendingAction({
                                type: 'DELETE_MESSAGE',
                                messageName: msg.name,
                                spaceDisplayName: selectedSpace.displayName || selectedSpace.name,
                                messagePreview: msg.text || '',
                              })
                            }
                            className={`p-1 rounded hover:bg-red-100 dark:hover:bg-red-950/50 hover:text-red-600 ${mutedText}`}
                            title="Delete message"
                            aria-label="Delete message"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
                        {msg.text || '(No plain-text body)'}
                      </p>

                      {/* Reactions row */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {(msg.emojiReactionSummaries || []).map((summary, idx) => {
                          const emoji = summary.emoji?.unicode || summary.emoji?.customEmoji?.emojiName;
                          if (!emoji) return null;
                          return (
                            <button
                              key={`${msg.name}-rx-${idx}`}
                              type="button"
                              onClick={() =>
                                summary.emoji?.unicode &&
                                handleToggleExistingReaction(msg, summary.emoji.unicode)
                              }
                              className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-mono-tabular hover:border-teal-500"
                            >
                              {emoji} {summary.reactionCount ?? 1}
                            </button>
                          );
                        })}
                        <div className="flex items-center gap-1 ml-auto">
                          {QUICK_EMOJIS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => handleToggleExistingReaction(msg, emoji)}
                              className="px-1.5 py-0.5 rounded text-xs hover:bg-slate-200 dark:hover:bg-slate-800"
                              title={`React with ${emoji}`}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </div>

              {/* Message Composer */}
              <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                {replyThreadName && (
                  <div className="flex items-center justify-between text-xs text-teal-600 dark:text-teal-400">
                    <span>Replying in thread {extractResourceId(replyThreadName)}</span>
                    <button
                      type="button"
                      onClick={() => setReplyThreadName(null)}
                      className="underline"
                    >
                      Clear thread
                    </button>
                  </div>
                )}
                <textarea
                  rows={3}
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  placeholder={`Message ${selectedSpace.displayName || 'this space'}...`}
                  className={`${inputClass} resize-none`}
                />
                {formValidationError && (
                  <p className="text-xs text-red-600 dark:text-red-400">{formValidationError}</p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setComposerText(
                        formatStudyShareTemplate({
                          mode,
                          senderName: userDisplayName,
                          senderId: userIdentifier,
                        })
                      )
                    }
                    className={`text-xs font-medium hover:underline ${mutedText}`}
                  >
                    Insert MTS {mode === 'admin' ? 'Cohort Notice' : 'Study Discussion'} Template
                  </button>
                  <button
                    type="button"
                    onClick={requestSendMessage}
                    disabled={!composerText.trim()}
                    className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send Message
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Contextual Drawer: Members / Space Notification Settings / Custom Emojis */}
        {rightDrawer !== 'none' && (
          <aside className={`lg:col-span-3 ${surfaceCard} rounded-xl p-4 space-y-4`}>
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider">
                {rightDrawer === 'members'
                  ? 'Space Members'
                  : rightDrawer === 'settings'
                    ? 'Space Notifications'
                    : 'Custom Emojis'}
              </h2>
              <button
                type="button"
                onClick={() => setRightDrawer('none')}
                aria-label="Close panel"
                className={`p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 ${mutedText}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {rightDrawer === 'members' && selectedSpace && (
              <div className="space-y-4">
                <form onSubmit={requestAddMember} className="space-y-2.5">
                  <label htmlFor="gc-add-member" className="text-xs font-medium block">
                    Add Workspace Member
                  </label>
                  <input
                    id="gc-add-member"
                    type="text"
                    value={newMemberInput}
                    onChange={(e) => setNewMemberInput(e.target.value)}
                    placeholder="user@yourdomain.com"
                    className={`${inputClass} text-xs`}
                  />
                  <select
                    value={newMemberRole}
                    onChange={(e) =>
                      setNewMemberRole(e.target.value as 'ROLE_MEMBER' | 'ROLE_MANAGER')
                    }
                    aria-label="Member role"
                    className={`${inputClass} text-xs`}
                  >
                    <option value="ROLE_MEMBER">Member</option>
                    <option value="ROLE_MANAGER">Space Manager</option>
                  </select>
                  <button
                    type="submit"
                    className="w-full px-3 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Review &amp; Add Member
                  </button>
                </form>

                <div className="space-y-2 max-h-[340px] overflow-y-auto">
                  {members.length === 0 ? (
                    <p className={`text-xs ${mutedText}`}>No members returned for this space.</p>
                  ) : (
                    members.map((m) => {
                      const label =
                        m.member?.displayName ||
                        extractResourceId(m.member?.name) ||
                        extractResourceId(m.name);
                      return (
                        <div
                          key={m.name}
                          className={`${subtleSurface} rounded-lg px-3 py-2 flex items-center justify-between gap-2`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium truncate">{label}</div>
                            <div className={`text-[11px] font-mono-tabular ${mutedText}`}>
                              {m.role === 'ROLE_MANAGER' ? 'Manager' : 'Member'} · {m.state || 'JOINED'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingAction({
                                type: 'REMOVE_MEMBER',
                                membershipName: m.name,
                                spaceDisplayName: selectedSpace.displayName || selectedSpace.name,
                                memberLabel: label,
                              })
                            }
                            aria-label={`Remove ${label}`}
                            className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {rightDrawer === 'settings' && selectedSpace && (
              <div className="space-y-4">
                <div className={`text-xs ${mutedText}`}>
                  Current status:{' '}
                  <span className="font-mono-tabular font-semibold">
                    {notifSetting?.muteSetting || 'UNMUTED'} ·{' '}
                    {notifSetting?.notificationSetting || 'ALL'}
                  </span>
                </div>
                <div className="space-y-2">
                  <label htmlFor="gc-mute-select" className="text-xs font-medium block">
                    Mute Setting
                  </label>
                  <select
                    id="gc-mute-select"
                    value={draftMuteSetting}
                    onChange={(e) => setDraftMuteSetting(e.target.value as 'UNMUTED' | 'MUTED')}
                    className={`${inputClass} text-xs`}
                  >
                    <option value="UNMUTED">Unmuted</option>
                    <option value="MUTED">Muted</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="gc-notif-select" className="text-xs font-medium block">
                    Notification Level
                  </label>
                  <select
                    id="gc-notif-select"
                    value={draftNotifSetting}
                    onChange={(e) =>
                      setDraftNotifSetting(
                        e.target.value as 'ALL' | 'MAIN_CONVERSATIONS' | 'FOR_YOU' | 'OFF'
                      )
                    }
                    className={`${inputClass} text-xs`}
                  >
                    <option value="ALL">All messages</option>
                    <option value="MAIN_CONVERSATIONS">Main conversations</option>
                    <option value="FOR_YOU">Mentions &amp; followed threads</option>
                    <option value="OFF">Off</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPendingAction({
                      type: 'UPDATE_SPACE_SETTINGS',
                      spaceName: selectedSpace.name,
                      spaceDisplayName: selectedSpace.displayName || selectedSpace.name,
                      muteSetting: draftMuteSetting,
                      notificationSetting: draftNotifSetting,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
                >
                  Review &amp; Save Preferences
                </button>
              </div>
            )}

            {rightDrawer === 'emojis' && (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto">
                {customEmojis.length === 0 ? (
                  <p className={`text-xs ${mutedText}`}>
                    No organization custom emojis returned for this Workspace domain.
                  </p>
                ) : (
                  customEmojis.map((emoji) => (
                    <div
                      key={emoji.name}
                      className={`${subtleSurface} rounded-lg px-3 py-2 flex items-center gap-2.5`}
                    >
                      {emoji.temporaryImageUri && (
                        <img
                          src={emoji.temporaryImageUri}
                          alt={emoji.emojiName || 'Custom emoji'}
                          className="w-5 h-5 object-contain"
                        />
                      )}
                      <span className="text-xs font-mono-tabular truncate">
                        {emoji.emojiName || extractResourceId(emoji.name)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Mandatory Explicit Confirmation Modal for ALL Mutating / Destructive Google Chat Operations */}
      {confirmationSpec && pendingAction && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gc-confirm-title"
        >
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#101B33] border border-slate-200 dark:border-slate-700 shadow-2xl p-6 space-y-4 text-slate-900 dark:text-slate-100">
            <div className="flex items-start gap-3">
              <div
                className={`p-2 rounded-lg shrink-0 ${
                  confirmationSpec.destructive
                    ? 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400'
                    : 'bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 id="gc-confirm-title" className="text-base font-bold">
                  {confirmationSpec.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {confirmationSpec.summary}
                </p>
              </div>
            </div>

            <dl className="rounded-lg bg-slate-50 dark:bg-[#0B1324] border border-slate-200 dark:border-slate-800 p-3.5 space-y-2 text-xs">
              {confirmationSpec.details.map((item) => (
                <div key={item.label} className="flex flex-col gap-0.5">
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {item.label}
                  </dt>
                  <dd className="text-slate-900 dark:text-slate-100 break-words">{item.value}</dd>
                </div>
              ))}
            </dl>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={executingMutation}
                onClick={() => setPendingAction(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={executingMutation}
                onClick={executeConfirmedAction}
                className={`px-4 py-2 rounded-lg text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                  confirmationSpec.destructive
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-teal-600 hover:bg-teal-700'
                }`}
              >
                {executingMutation && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {confirmationSpec.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
