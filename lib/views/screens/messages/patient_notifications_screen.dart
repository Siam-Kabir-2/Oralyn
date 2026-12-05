import 'dart:async';

import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../models/screening_result.dart';
import '../../../services/patient_notification_service.dart';
import 'case_chat_screen.dart';

class PatientNotificationsButton extends StatefulWidget {
  const PatientNotificationsButton({
    super.key,
    required this.accountId,
    required this.findScreening,
    this.service,
  });

  final String? accountId;
  final Future<ScreeningResult?> Function(String id) findScreening;
  final PatientNotificationService? service;

  @override
  State<PatientNotificationsButton> createState() =>
      _PatientNotificationsButtonState();
}

class _PatientNotificationsButtonState extends State<PatientNotificationsButton>
    with WidgetsBindingObserver, AutomaticKeepAliveClientMixin {
  late final _notifications = _PatientNotifications(
    widget.accountId,
    widget.service ?? PatientNotificationService(),
  );
  Timer? _timer;

  @override
  bool get wantKeepAlive => true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (widget.accountId != null) {
      unawaited(_notifications.refresh());
      _startPolling();
    }
  }

  void _startPolling() {
    _timer ??= Timer.periodic(const Duration(seconds: 45), (_) {
      unawaited(_notifications.refresh());
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (widget.accountId == null) return;
    if (state == AppLifecycleState.resumed) {
      unawaited(_notifications.refresh());
      _startPolling();
    } else {
      _timer?.cancel();
      _timer = null;
    }
  }

  void _open() {
    unawaited(_notifications.refresh());
    Navigator.push<void>(
      context,
      MaterialPageRoute(
        builder: (_) => _PatientNotificationsScreen(
          notifications: _notifications,
          findScreening: widget.findScreening,
        ),
      ),
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    _notifications.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    return ListenableBuilder(
      listenable: _notifications,
      builder: (context, _) {
        final unread = _notifications.unreadCount;
        return IconButton.outlined(
          tooltip:
              unread == 0 ? 'Notifications' : 'Notifications ($unread unread)',
          onPressed: _open,
          style: IconButton.styleFrom(
            backgroundColor: AppColors.surface,
            side: const BorderSide(color: AppColors.divider),
            minimumSize: const Size.square(48),
          ),
          icon: Badge(
            isLabelVisible: unread > 0,
            backgroundColor: AppColors.brandPrimary,
            child: const Icon(Icons.notifications_none_rounded, size: 21),
          ),
        );
      },
    );
  }
}

class _PatientNotifications extends ChangeNotifier {
  _PatientNotifications(this.accountId, this.service);

  final String? accountId;
  final PatientNotificationService service;
  final _readIds = <String>{};
  var feed = (items: <PatientNotification>[], incomplete: false);
  bool loading = false;
  bool _closed = false;
  SharedPreferences? _preferences;

  String get _storageKey => 'oralyn_notification_read_$accountId';

  bool isRead(PatientNotification item) => _readIds.contains(item.id);

  int get unreadCount => feed.items.where((item) => !isRead(item)).length;

  Future<void> refresh() async {
    if (_closed || accountId == null || loading) return;
    loading = true;
    notifyListeners();
    try {
      if (_preferences == null) await _loadReadIds();
      if (_closed) return;
      feed = await service.load();
    } catch (_) {
      feed = (items: feed.items, incomplete: true);
    } finally {
      loading = false;
      if (!_closed) notifyListeners();
    }
  }

  Future<void> _loadReadIds() async {
    try {
      _preferences = await SharedPreferences.getInstance();
      _readIds.addAll(_preferences?.getStringList(_storageKey) ?? []);
    } catch (_) {
      // Notifications can still be used if device storage is unavailable.
    }
  }

  void markRead(Iterable<PatientNotification> items) {
    if (_closed) return;
    _readIds.addAll(items.map((item) => item.id));
    unawaited(_saveReadIds());
    notifyListeners();
  }

  Future<void> _saveReadIds() async {
    try {
      await _preferences?.setStringList(_storageKey, _readIds.toList());
    } catch (_) {
      // Keep the current session's read state if device storage is unavailable.
    }
  }

  @override
  void dispose() {
    _closed = true;
    service.close();
    super.dispose();
  }
}

class _PatientNotificationsScreen extends StatelessWidget {
  const _PatientNotificationsScreen({
    required this.notifications,
    required this.findScreening,
  });

  final _PatientNotifications notifications;
  final Future<ScreeningResult?> Function(String id) findScreening;

  Future<void> _open(BuildContext context, PatientNotification item) async {
    notifications.markRead([item]);
    final conversation = item.conversation;
    if (conversation != null) {
      await Navigator.push<void>(
        context,
        MaterialPageRoute(
          builder: (_) => CaseThreadScreen(
            conversation: conversation,
            isDoctor: false,
          ),
        ),
      );
      return;
    }
    final result = await findScreening(item.screeningId);
    if (!context.mounted) return;
    await Navigator.pushNamed<void>(
      context,
      result == null ? AppRoutes.history : AppRoutes.historyDetail,
      arguments: result,
    );
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
        listenable: notifications,
        builder: (context, _) {
          final items = notifications.feed.items;
          final localizations = MaterialLocalizations.of(context);
          return Scaffold(
            appBar: AppBar(
              title: const Text('Notifications'),
              actions: [
                IconButton(
                  tooltip: 'Mark all as read',
                  onPressed: notifications.unreadCount == 0
                      ? null
                      : () => notifications.markRead(items),
                  icon: const Icon(Icons.done_all_rounded),
                ),
              ],
            ),
            body: RefreshIndicator(
              onRefresh: notifications.refresh,
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
                children: [
                  if (notifications.loading && items.isEmpty)
                    const Center(child: CircularProgressIndicator()),
                  if (notifications.feed.incomplete)
                    ListTile(
                      title: Text(items.isEmpty
                          ? 'Notifications are unavailable.'
                          : 'Some updates are temporarily unavailable.'),
                      trailing: TextButton(
                        onPressed: notifications.refresh,
                        child: const Text('Try again'),
                      ),
                    ),
                  if (items.isEmpty &&
                      !notifications.loading &&
                      !notifications.feed.incomplete)
                    ListTile(
                      leading: const Icon(Icons.notifications_off_outlined),
                      title: Text(notifications.accountId == null
                          ? 'Sign in to view notifications'
                          : 'No notifications yet'),
                    ),
                  for (final item in items)
                    Card(
                      child: ListTile(
                        leading: CircleAvatar(
                          backgroundColor: AppColors.illustrationWash,
                          foregroundColor: AppColors.primaryDark,
                          child: Icon(item.conversation == null
                              ? Icons.rate_review_outlined
                              : Icons.chat_bubble_outline_rounded),
                        ),
                        title: Text(item.conversation == null
                            ? 'Doctor review ready'
                            : 'New case message'),
                        subtitle: Text(
                          '${item.doctorName} · ${localizations.formatShortDate(item.occurredAt.toLocal())}',
                        ),
                        trailing: notifications.isRead(item)
                            ? const Icon(Icons.chevron_right_rounded)
                            : const Icon(Icons.fiber_manual_record,
                                color: AppColors.primaryDark,
                                size: 10,
                                semanticLabel: 'Unread'),
                        onTap: () => _open(context, item),
                      ),
                    ),
                ],
              ),
            ),
          );
        },
      );
}
