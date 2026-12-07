import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'case_message_service.dart';
import 'patient_notification_service.dart';

class PatientNotifications extends ChangeNotifier with WidgetsBindingObserver {
  PatientNotifications(this.accountId, this.service) {
    if (accountId == null) return;
    WidgetsBinding.instance.addObserver(this);
    final lifecycle = WidgetsBinding.instance.lifecycleState;
    if (lifecycle == null || lifecycle == AppLifecycleState.resumed) {
      _startPolling();
    }
  }

  final String? accountId;
  final PatientNotificationService service;
  final _readIds = <String>{};
  final _seenMessages = <String, ({DateTime at, String id})>{};
  var feed = (items: <PatientNotification>[], incomplete: false);
  bool loading = false;
  bool _closed = false;
  Timer? _timer;
  Future<SharedPreferences>? _preferences;
  String get _storageKey => 'oralyn_notification_read_$accountId';
  String get _chatStorageKey => 'oralyn_chat_seen_$accountId';

  bool isRead(PatientNotification item) =>
      _readIds.contains(item.id) || _messageWasSeen(item);

  int get unreadCount => feed.items.where((item) => !isRead(item)).length;

  bool get hasUnreadChats => feed.items
      .any((item) => item.conversation != null && !_messageWasSeen(item));

  bool _messageWasSeen(PatientNotification item) {
    final seen = _seenMessages[item.conversation?.assignmentId];
    return seen != null && !_isAfter(item.occurredAt, item.id, seen);
  }

  bool _isAfter(DateTime at, String id, ({DateTime at, String id}) seen) =>
      at.isAfter(seen.at) || (at == seen.at && id.compareTo(seen.id) > 0);

  void _startPolling() {
    unawaited(refresh());
    _timer ??= Timer.periodic(const Duration(seconds: 45), (_) {
      unawaited(refresh());
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _startPolling();
    } else {
      _timer?.cancel();
      _timer = null;
    }
  }

  Future<void> refresh() async {
    if (_closed || accountId == null || loading) return;
    loading = true;
    notifyListeners();
    try {
      await (_preferences ??= _loadReadState());
    } catch (_) {
      // Device storage errors do not prevent an in-session notification feed.
      _preferences = null;
    }
    try {
      if (_closed) return;
      final next = await service.load();
      if (!_closed) feed = next;
    } catch (_) {
      if (!_closed) feed = (items: feed.items, incomplete: true);
    } finally {
      loading = false;
      if (!_closed) notifyListeners();
    }
  }

  Future<SharedPreferences> _loadReadState() async {
    final preferences = await SharedPreferences.getInstance();
    if (_closed) return preferences;
    _readIds.addAll(preferences.getStringList(_storageKey) ?? []);
    for (final value in preferences.getStringList(_chatStorageKey) ?? []) {
      try {
        final entry = jsonDecode(value);
        if (entry
            case [final String assignment, final String at, final String id]) {
          final date = DateTime.tryParse(at);
          if (date != null) _advance(assignment, date, id);
        }
      } on FormatException {
        // Ignore an invalid local record.
      }
    }
    return preferences;
  }

  bool _advance(String assignment, DateTime at, String id) {
    final before = _seenMessages[assignment];
    if (before != null && !_isAfter(at, id, before)) return false;
    _seenMessages[assignment] = (at: at, id: id);
    return true;
  }

  void markRead(Iterable<PatientNotification> items) {
    if (_closed || accountId == null) return;
    _readIds.addAll(items.map((item) => item.id));
    unawaited(_save(_storageKey, () => _readIds.toList()));
    notifyListeners();
  }

  void markConversationSeen(
      String assignmentId, Iterable<CaseMessage> messages) {
    if (_closed || accountId == null) return;
    // The thread displays messages oldest first.
    final latest =
        messages.where((message) => !message.senderIsSelf).lastOrNull;
    if (latest == null ||
        !_advance(assignmentId, latest.createdAt, 'message:${latest.id}')) {
      return;
    }
    unawaited(_save(
        _chatStorageKey,
        () => [
              for (final entry in _seenMessages.entries)
                jsonEncode([
                  entry.key,
                  entry.value.at.toUtc().toIso8601String(),
                  entry.value.id
                ]),
            ]));
    notifyListeners();
  }

  Future<void> _save(String key, List<String> Function() values) async {
    try {
      final preferences = await (_preferences ??= _loadReadState());
      if (!_closed) await preferences.setStringList(key, values());
    } catch (_) {
      // Keep the current session's read state if device storage is unavailable.
    }
  }

  @override
  void dispose() {
    _closed = true;
    _timer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    service.close();
    super.dispose();
  }
}

class PatientNotificationScope extends StatefulWidget {
  const PatientNotificationScope({
    super.key,
    required this.accountId,
    required this.child,
    this.service,
  });

  final String? accountId;
  final Widget child;
  final PatientNotificationService? service;

  static PatientNotifications? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<_NotificationState>()?.value;

  @override
  State<PatientNotificationScope> createState() =>
      _PatientNotificationScopeState();
}

class _PatientNotificationScopeState extends State<PatientNotificationScope> {
  late final _notifications = PatientNotifications(
      widget.accountId, widget.service ?? PatientNotificationService());

  @override
  void dispose() {
    _notifications.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) =>
      _NotificationState(value: _notifications, child: widget.child);
}

class _NotificationState extends InheritedWidget {
  const _NotificationState({required this.value, required super.child});

  final PatientNotifications value;

  @override
  bool updateShouldNotify(_NotificationState oldWidget) =>
      oldWidget.value != value;
}
