import 'case_message_service.dart';
import 'review_request_service.dart';

class PatientNotification {
  const PatientNotification({
    required this.id,
    required this.screeningId,
    required this.doctorName,
    required this.occurredAt,
    this.conversation,
  });

  final String id;
  final String screeningId;
  final String doctorName;
  final DateTime occurredAt;
  final CaseConversation? conversation;
}

typedef PatientNotificationFeed = ({
  List<PatientNotification> items,
  bool incomplete,
});

class PatientNotificationService {
  PatientNotificationService({
    CaseMessageService? messages,
    ReviewRequestService? reviews,
  })  : _messages = messages ?? CaseMessageService(),
        _reviews = reviews ?? ReviewRequestService(),
        _ownsMessages = messages == null,
        _ownsReviews = reviews == null;

  final CaseMessageService _messages;
  final ReviewRequestService _reviews;
  final bool _ownsMessages;
  final bool _ownsReviews;

  CaseMessageService get messages => _messages;

  // The conversation list reports its newest timestamp but omits the sender.
  // Inspect recent threads only when that timestamp changes.
  final _latest = <String, ({DateTime at, PatientNotification? item})>{};

  Future<PatientNotificationFeed> load() async {
    final (reviews, messages) = await (
      _reviews.feedback().then(_reviewNotifications).onError((_, __) => null),
      _messageNotifications(),
    ).wait;
    final items = [...?reviews, ...messages.items]
      ..sort((a, b) => b.occurredAt.compareTo(a.occurredAt));
    return (items: items, incomplete: reviews == null || messages.incomplete);
  }

  List<PatientNotification>? _reviewNotifications(
      List<Map<String, dynamic>> rows) {
    final items = <PatientNotification>[];
    for (final row in rows) {
      final reviewId = row['review_id'];
      final screeningId = row['screening_id'];
      final submittedAt = DateTime.tryParse('${row['submitted_at']}');
      if (reviewId is! String ||
          screeningId is! String ||
          submittedAt == null) {
        continue;
      }
      items.add(PatientNotification(
        id: 'review:$reviewId:${submittedAt.toUtc().toIso8601String()}',
        screeningId: screeningId,
        doctorName: row['doctor_name'] as String? ?? 'Your Doctor',
        occurredAt: submittedAt,
      ));
    }
    return items;
  }

  Future<PatientNotificationFeed> _messageNotifications() async {
    final List<CaseConversation> conversations;
    try {
      conversations = await _messages.conversations();
    } catch (_) {
      return (
        items: [
          for (final entry in _latest.values)
            if (entry.item case final item?) item
        ],
        incomplete: true,
      );
    }
    final recent = conversations
        .where((conversation) => conversation.lastMessageAt != null)
        .toList();
    final recentIds =
        recent.map((conversation) => conversation.assignmentId).toSet();
    _latest.removeWhere((id, _) => !recentIds.contains(id));
    final items = <PatientNotification>[];
    var incomplete = false;
    Future<void> inspect(CaseConversation conversation) async {
      try {
        final item = await _latestIncoming(conversation);
        if (item != null) items.add(item);
      } catch (_) {
        incomplete = true;
        if (_cachedNotification(conversation) case final item?) items.add(item);
      }
    }

    const batchSize = 6;
    for (var start = 0; start < recent.length; start += batchSize) {
      await Future.wait(recent.skip(start).take(batchSize).map(inspect));
    }
    return (items: items, incomplete: incomplete);
  }

  Future<PatientNotification?> _latestIncoming(
      CaseConversation conversation) async {
    final id = conversation.assignmentId;
    final at = conversation.lastMessageAt!;
    final cached = _latest[id];
    if (cached != null && cached.at == at) {
      return _cachedNotification(conversation);
    }
    // The latest conversation update can be an outgoing message. Look back
    // until we find an incoming one or reach an already inspected page.
    CaseMessage? before;
    const pageSize = 50;
    while (true) {
      final page =
          await _messages.messages(id, before: before, limit: pageSize);
      final message = page.where((item) => !item.senderIsSelf).firstOrNull;
      if (message != null) {
        final item = _messageNotification(
            conversation, 'message:${message.id}', message.createdAt);
        _latest[id] = (at: at, item: item);
        return item;
      }
      if (page.length < pageSize ||
          (cached != null && page.last.createdAt.isBefore(cached.at))) {
        final item = _cachedNotification(conversation);
        _latest[id] = (at: at, item: item);
        return item;
      }
      before = page.last;
    }
  }

  PatientNotification? _cachedNotification(CaseConversation conversation) {
    final item = _latest[conversation.assignmentId]?.item;
    if (item == null) return null;
    return _messageNotification(conversation, item.id, item.occurredAt);
  }

  PatientNotification _messageNotification(
    CaseConversation conversation,
    String id,
    DateTime occurredAt,
  ) =>
      PatientNotification(
        id: id,
        screeningId: conversation.screeningId,
        doctorName: conversation.doctorName,
        occurredAt: occurredAt,
        conversation: conversation,
      );

  void close() {
    if (_ownsMessages) _messages.close();
    if (_ownsReviews) _reviews.close();
  }
}
