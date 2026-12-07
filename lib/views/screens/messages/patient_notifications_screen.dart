import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../models/screening_result.dart';
import '../../../services/patient_notification_service.dart';
import '../../../services/patient_notification_state.dart';
import 'case_chat_screen.dart';

class PatientNotificationsButton extends StatelessWidget {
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
  Widget build(BuildContext context) {
    if (PatientNotificationScope.maybeOf(context) != null) {
      return _NotificationBell(findScreening: findScreening);
    }
    return PatientNotificationScope(
      key: ValueKey(accountId),
      accountId: accountId,
      service: service,
      child: _NotificationBell(findScreening: findScreening),
    );
  }
}

class _NotificationBell extends StatelessWidget {
  const _NotificationBell({required this.findScreening});

  final Future<ScreeningResult?> Function(String id) findScreening;

  @override
  Widget build(BuildContext context) {
    final notifications = PatientNotificationScope.maybeOf(context)!;
    return ListenableBuilder(
      listenable: notifications,
      builder: (context, _) {
        final unread = notifications.unreadCount;
        return IconButton(
          tooltip:
              unread == 0 ? 'Notifications' : 'Notifications ($unread unread)',
          onPressed: () {
            unawaited(notifications.refresh());
            Navigator.push<void>(
              context,
              MaterialPageRoute(
                builder: (_) => _PatientNotificationsScreen(
                  notifications: notifications,
                  findScreening: findScreening,
                ),
              ),
            );
          },
          color: AppColors.primaryDark,
          icon: Badge(
            isLabelVisible: unread > 0,
            backgroundColor: AppColors.brandPrimary,
            child: const Icon(Icons.notifications_none_rounded),
          ),
        );
      },
    );
  }
}

class _PatientNotificationsScreen extends StatelessWidget {
  const _PatientNotificationsScreen({
    required this.notifications,
    required this.findScreening,
  });

  final PatientNotifications notifications;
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
            service: notifications.service.messages,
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
