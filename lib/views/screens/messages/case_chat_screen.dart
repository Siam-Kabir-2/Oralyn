import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../widgets/common/paper_surface.dart';
import '../../../services/case_message_service.dart';
import '../../../services/patient_notification_state.dart';
import '../../widgets/common/page_layout.dart';
import '../../../core/theme/app_tokens.dart';

void _showConversationInfo(BuildContext context, {String? caseCode}) {
  showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    builder: (sheetContext) => SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Row(children: [
            const Icon(Icons.lock_outline_rounded, color: AppColors.accent),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                  caseCode == null ? 'Private messages' : 'Case $caseCode',
                  style: Theme.of(context).textTheme.titleLarge),
            ),
            IconButton(
              onPressed: () => Navigator.pop(sheetContext),
              tooltip: 'Close details',
              icon: const Icon(Icons.close_rounded),
            ),
          ]),
          const SizedBox(height: 12),
          const ListTile(
            contentPadding: EdgeInsets.zero,
            leading:
                Icon(Icons.verified_user_outlined, color: AppColors.accent),
            title: Text('Assigned case only'),
            subtitle: Text(
                'Only the Patient and assigned verified Doctor can read these messages.'),
          ),
          const ListTile(
            contentPadding: EdgeInsets.zero,
            leading: Icon(Icons.schedule_outlined, color: AppColors.accent),
            title: Text('Not continuously monitored'),
            subtitle: Text('For urgent symptoms, seek in-person care.'),
          ),
        ]),
      ),
    ),
  );
}

class CaseConversationsScreen extends StatefulWidget {
  const CaseConversationsScreen({
    super.key,
    required this.isDoctor,
    this.embedded = false,
    this.active = true,
    this.service,
    this.onOpen,
  });

  final bool isDoctor;
  final bool embedded;
  final bool active;
  final CaseMessageService? service;
  final ValueChanged<CaseConversation>? onOpen;

  @override
  State<CaseConversationsScreen> createState() =>
      _CaseConversationsScreenState();
}

class _CaseConversationsScreenState extends State<CaseConversationsScreen> {
  late final service = widget.service ?? CaseMessageService();
  late Future<List<CaseConversation>> conversations = service.conversations();

  void _refresh() => setState(() => conversations = service.conversations());

  @override
  void didUpdateWidget(covariant CaseConversationsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active && !oldWidget.active) {
      conversations = service.conversations();
    }
  }

  @override
  void dispose() {
    if (widget.service == null) service.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final content = PaperSurface(
        child: SafeArea(
      child: FutureBuilder<List<CaseConversation>>(
        future: conversations,
        builder: (context, snapshot) {
          if (!snapshot.hasData) {
            return Center(
              child: snapshot.hasError
                  ? Padding(
                      padding: const EdgeInsets.all(AppSpace.page),
                      child: PageStateCard(
                        icon: Icons.wifi_off_rounded,
                        title: 'Conversations are unavailable.',
                        action: OutlinedButton.icon(
                          onPressed: _refresh,
                          icon: const Icon(Icons.refresh_rounded),
                          label: const Text('Try again'),
                        ),
                      ),
                    )
                  : const CircularProgressIndicator(),
            );
          }
          final rows = snapshot.data!;
          return PageList(
            onRefresh: () async {
              _refresh();
              // The FutureBuilder presents any request error with a retry.
              await conversations.then<void>((_) {}, onError: (Object _) {});
            },
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                      child: PageIntro(
                    icon: Icons.forum_outlined,
                    title:
                        widget.isDoctor ? 'Patient conversations' : 'Messages',
                    description:
                        'Private case messages · not an emergency service',
                  )),
                  IconButton(
                    onPressed: () => _showConversationInfo(context),
                    icon: const Icon(Icons.info_outline_rounded),
                    tooltip: 'Message details',
                  ),
                ],
              ),
              const SizedBox(height: AppSpace.section),
              if (rows.isEmpty)
                PageStateCard(
                  icon: Icons.mark_chat_unread_outlined,
                  title: 'No conversations yet',
                  description: widget.isDoctor
                      ? 'A conversation appears when a Patient assigns a screening to your verified account.'
                      : 'Select a verified Doctor from a screening result to start a private case conversation.',
                ),
              for (final conversation in rows) ...[
                _ConversationCard(
                  conversation: conversation,
                  isDoctor: widget.isDoctor,
                  onTap: () async {
                    final open = widget.onOpen;
                    if (open != null) {
                      open(conversation);
                    } else {
                      await Navigator.push(
                        context,
                        MaterialPageRoute<void>(
                          builder: (_) => CaseThreadScreen(
                            conversation: conversation,
                            isDoctor: widget.isDoctor,
                            service: service,
                          ),
                        ),
                      );
                      if (mounted) _refresh();
                    }
                  },
                ),
                const SizedBox(height: 8),
              ],
            ],
          );
        },
      ),
    ));
    return widget.embedded
        ? content
        : Scaffold(
            appBar: AppBar(title: const Text('Messages')), body: content);
  }
}

class _ConversationCard extends StatelessWidget {
  const _ConversationCard({
    required this.conversation,
    required this.isDoctor,
    required this.onTap,
  });

  final CaseConversation conversation;
  final bool isDoctor;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final shortCase = (conversation.screeningId.length >= 8
            ? conversation.screeningId.substring(0, 8)
            : conversation.screeningId)
        .toUpperCase();
    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(22),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
          child: Row(children: [
            PageGlyph(
                icon: isDoctor
                    ? Icons.folder_shared_outlined
                    : Icons.medical_services_outlined),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(isDoctor ? 'Case $shortCase' : conversation.doctorName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.titleMedium),
                  const SizedBox(height: 3),
                  Text(
                      conversation.lastMessagePreview ??
                          'Open the private case conversation',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: AppColors.secondaryText)),
                  const SizedBox(height: 4),
                  Text(conversation.isActive ? 'Active' : 'Closed',
                      style: TextStyle(
                          color: conversation.isActive
                              ? AppColors.accent
                              : AppColors.secondaryText,
                          fontWeight: FontWeight.w700,
                          fontSize: 12)),
                ],
              ),
            ),
            const SizedBox(width: 8),
            const Icon(Icons.chevron_right_rounded,
                color: AppColors.secondaryText),
          ]),
        ),
      ),
    );
  }
}

class CaseThreadScreen extends StatefulWidget {
  const CaseThreadScreen({
    super.key,
    required this.conversation,
    required this.isDoctor,
    this.embedded = false,
    this.onBack,
    this.service,
  });

  final CaseConversation conversation;
  final bool isDoctor;
  final bool embedded;
  final VoidCallback? onBack;
  final CaseMessageService? service;

  @override
  State<CaseThreadScreen> createState() => _CaseThreadScreenState();
}

class _CaseThreadScreenState extends State<CaseThreadScreen> {
  late final service = widget.service ?? CaseMessageService();
  final composer = TextEditingController();
  final scroll = ScrollController();
  final messages = <CaseMessage>[];
  Timer? refreshTimer;
  bool loading = true;
  bool refreshing = false;
  bool recentLoaded = false;
  bool loadingEarlier = false;
  bool hasEarlier = false;
  bool sending = false;
  late bool active = widget.conversation.isActive;
  String? error;
  String? pendingId;
  String? pendingBody;

  @override
  void initState() {
    super.initState();
    scroll.addListener(_queueMarkVisibleMessagesSeen);
    _refresh();
    refreshTimer =
        Timer.periodic(const Duration(seconds: 10), (_) => _refresh());
  }

  @override
  void dispose() {
    refreshTimer?.cancel();
    scroll.removeListener(_queueMarkVisibleMessagesSeen);
    composer.dispose();
    scroll.dispose();
    if (widget.service == null) service.close();
    super.dispose();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Register for route and tab visibility changes.
    ModalRoute.isCurrentOf(context);
    TickerMode.valuesOf(context);
    _queueMarkVisibleMessagesSeen();
  }

  void _queueMarkVisibleMessagesSeen() => WidgetsBinding.instance
      .addPostFrameCallback((_) => _markVisibleMessagesSeen());

  void _markVisibleMessagesSeen() {
    if (!mounted || widget.isDoctor || !recentLoaded) return;
    final state = WidgetsBinding.instance.lifecycleState;
    if ((state != null && state != AppLifecycleState.resumed) ||
        !TickerMode.valuesOf(context).enabled ||
        ModalRoute.isCurrentOf(context) == false ||
        !scroll.hasClients ||
        scroll.position.extentAfter > 36) {
      return;
    }
    PatientNotificationScope.maybeOf(context)?.markConversationSeen(
      widget.conversation.assignmentId,
      messages,
    );
  }

  void _merge(Iterable<CaseMessage> incoming) {
    final byId = {for (final item in messages) item.id: item};
    for (final item in incoming) {
      byId[item.id] = item;
    }
    messages
      ..clear()
      ..addAll(byId.values);
    messages.sort((a, b) {
      final order = a.createdAt.compareTo(b.createdAt);
      return order == 0 ? a.id.compareTo(b.id) : order;
    });
  }

  Future<void> _refresh() async {
    if (!mounted || loadingEarlier || refreshing) return;
    refreshing = true;
    try {
      final latest = await service.messages(widget.conversation.assignmentId);
      if (!mounted) return;
      final wasAtEnd = scroll.hasClients && scroll.position.extentAfter <= 36;
      setState(() {
        _merge(latest);
        if (!recentLoaded) hasEarlier = latest.length == 50;
        recentLoaded = true;
        loading = false;
        error = null;
      });
      if (messages.length == latest.length || (!widget.isDoctor && wasAtEnd)) {
        _scrollToBottom();
      }
      _queueMarkVisibleMessagesSeen();
    } on CaseMessageException catch (exception) {
      if (!mounted) return;
      setState(() {
        loading = false;
        error = exception.message;
        if (exception.message.contains('no longer available')) active = false;
      });
    } finally {
      refreshing = false;
    }
  }

  Future<void> _loadEarlier() async {
    if (loadingEarlier || messages.isEmpty) return;
    setState(() => loadingEarlier = true);
    try {
      final page = await service.messages(widget.conversation.assignmentId,
          before: messages.first);
      if (!mounted) return;
      setState(() {
        _merge(page);
        hasEarlier = page.length == 50;
        error = null;
      });
    } on CaseMessageException catch (exception) {
      if (mounted) setState(() => error = exception.message);
    } finally {
      if (mounted) setState(() => loadingEarlier = false);
    }
  }

  Future<void> _send() async {
    final body = composer.text.trim();
    if (!active || sending || body.isEmpty) return;
    final id = pendingBody == body && pendingId != null
        ? pendingId!
        : CaseMessageService.newMessageId();
    setState(() {
      sending = true;
      pendingId = id;
      pendingBody = body;
      error = null;
    });
    try {
      final message = await service.send(widget.conversation.assignmentId, body,
          clientMessageId: id);
      if (!mounted) return;
      setState(() {
        _merge([message]);
        composer.clear();
        pendingId = null;
        pendingBody = null;
      });
      _scrollToBottom();
    } on CaseMessageException catch (exception) {
      if (!mounted) return;
      setState(() {
        error = exception.message;
        if (exception.message.contains('no longer available')) active = false;
      });
    } finally {
      if (mounted) setState(() => sending = false);
    }
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !scroll.hasClients) return;
      scroll.animateTo(scroll.position.maxScrollExtent,
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOutCubic);
    });
  }

  @override
  Widget build(BuildContext context) {
    final screeningId = widget.conversation.screeningId;
    final shortCase =
        (screeningId.length >= 8 ? screeningId.substring(0, 8) : screeningId)
            .toUpperCase();
    final content = PaperSurface(
        child: SafeArea(
      child: Column(children: [
        Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(
              horizontal: AppSpace.medium, vertical: AppSpace.gap),
          decoration: const BoxDecoration(
            color: AppColors.surface,
            border: Border(bottom: BorderSide(color: AppColors.surfaceOutline)),
          ),
          child: Row(children: [
            const PageGlyph(icon: Icons.shield_outlined, size: 38),
            const SizedBox(width: 10),
            Expanded(
                child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                    widget.isDoctor
                        ? 'Case $shortCase'
                        : widget.conversation.doctorName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: Theme.of(context).textTheme.titleMedium),
                Text(active ? 'Private assigned case' : 'Conversation closed',
                    style: const TextStyle(
                        color: AppColors.secondaryText, fontSize: 12)),
              ],
            )),
            IconButton(
                onPressed: _refresh,
                icon: const Icon(Icons.refresh_rounded),
                tooltip: 'Refresh messages'),
            IconButton(
                onPressed: () =>
                    _showConversationInfo(context, caseCode: shortCase),
                icon: const Icon(Icons.info_outline_rounded),
                tooltip: 'Case message details'),
          ]),
        ),
        Expanded(
          child: loading
              ? const Center(child: CircularProgressIndicator())
              : PageList(
                  onRefresh: _refresh,
                  controller: scroll,
                  padding: const EdgeInsets.fromLTRB(AppSpace.medium,
                      AppSpace.medium, AppSpace.medium, AppSpace.page),
                  children: [
                    if (hasEarlier)
                      Center(
                          child: TextButton(
                              onPressed: loadingEarlier ? null : _loadEarlier,
                              child: Text(loadingEarlier
                                  ? 'Loading…'
                                  : 'Load earlier messages'))),
                    if (messages.isEmpty)
                      const PageStateCard(
                        icon: Icons.mark_chat_unread_outlined,
                        title: 'Start the conversation',
                        description:
                            'Only the Patient and assigned verified Doctor can read case messages.',
                      ),
                    for (final message in messages)
                      _MessageBubble(message: message),
                  ],
                ),
        ),
        if (error != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 0, 18, 8),
            child:
                Text(error!, style: const TextStyle(color: AppColors.danger)),
          ),
        Container(
          padding: const EdgeInsets.fromLTRB(12, 8, 12, 10),
          decoration: const BoxDecoration(
            color: AppColors.surface,
            border: Border(top: BorderSide(color: AppColors.surfaceOutline)),
          ),
          child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
            Expanded(
                child: TextField(
              controller: composer,
              enabled: active && !sending,
              minLines: 1,
              maxLines: 4,
              maxLength: 2000,
              textCapitalization: TextCapitalization.sentences,
              decoration: InputDecoration(
                hintText: active ? 'Write a case message' : 'Messaging closed',
                counterText: '',
                isDense: true,
              ),
            )),
            const SizedBox(width: 8),
            IconButton.filled(
              onPressed: active && !sending ? _send : null,
              icon: sending
                  ? const SizedBox.square(
                      dimension: 18,
                      child: CircularProgressIndicator(strokeWidth: 2))
                  : const Icon(Icons.arrow_upward_rounded),
              tooltip: 'Send message',
            ),
          ]),
        ),
      ]),
    ));
    return widget.embedded
        ? content
        : Scaffold(
            appBar: AppBar(title: const Text('Case messages')), body: content);
  }
}

class _MessageBubble extends StatelessWidget {
  const _MessageBubble({required this.message});
  final CaseMessage message;

  @override
  Widget build(BuildContext context) {
    final local = message.createdAt.toLocal();
    final time = '${local.hour.toString().padLeft(2, '0')}:'
        '${local.minute.toString().padLeft(2, '0')}';
    return Align(
      alignment:
          message.senderIsSelf ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        constraints: const BoxConstraints(maxWidth: 300),
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.fromLTRB(15, 12, 15, 10),
        decoration: BoxDecoration(
          color:
              message.senderIsSelf ? AppColors.accentTint : AppColors.surface,
          borderRadius: BorderRadius.circular(18),
          border: message.senderIsSelf
              ? null
              : Border.all(color: AppColors.divider),
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Text(message.body,
              style: const TextStyle(color: AppColors.text, height: 1.4)),
          const SizedBox(height: 5),
          Text(time,
              style: const TextStyle(
                  fontSize: 11, color: AppColors.secondaryText)),
        ]),
      ),
    );
  }
}
