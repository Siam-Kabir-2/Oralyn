import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import 'api_settings_service.dart';
import 'clerk_session_provider.dart';

class ReviewRequestStatus {
  const ReviewRequestStatus(
      {required this.id,
      required this.screeningId,
      required this.status,
      this.assignmentId,
      this.preferredDoctorDirectoryId,
      this.preferredDoctorName});
  final String id;
  final String screeningId;
  final String status;
  final String? assignmentId;
  final String? preferredDoctorDirectoryId;
  final String? preferredDoctorName;

  factory ReviewRequestStatus.fromJson(Map<String, dynamic> json) {
    final id = json['id'];
    final screeningId = json['screening_id'];
    final status = json['status'];
    if (id is! String || status is! String) {
      throw const FormatException('Review request response is invalid.');
    }
    return ReviewRequestStatus(
      id: id,
      screeningId: screeningId is String ? screeningId : '',
      status: status,
      assignmentId: json['assignment_id'] as String?,
      preferredDoctorDirectoryId:
          json['preferred_doctor_directory_id'] as String?,
      preferredDoctorName: json['preferred_doctor_name'] as String?,
    );
  }
}

class ReviewRequestException implements Exception {
  const ReviewRequestException(this.message, {this.statusCode});
  final String message;
  final int? statusCode;
}

class ReviewRequestService {
  ReviewRequestService(
      {http.Client? client,
      Uri? predictionEndpoint,
      Future<String?> Function()? tokenProvider,
      ApiSettingsService? settingsService})
      : _client = client ?? http.Client(),
        _ownsClient = client == null,
        _predictionEndpoint = predictionEndpoint,
        _tokenProvider = tokenProvider ?? ClerkSessionProvider.token,
        _settingsService = settingsService ?? ApiSettingsService();

  final http.Client _client;
  final bool _ownsClient;
  final Uri? _predictionEndpoint;
  final Future<String?> Function() _tokenProvider;
  final ApiSettingsService _settingsService;

  Future<({Uri base, String token})> _context() async {
    final token = await _tokenProvider();
    if (token == null || token.isEmpty) {
      throw const ReviewRequestException(
          'Your session has ended. Sign in again.');
    }
    final endpoint =
        _predictionEndpoint ?? await _settingsService.getPredictionUri();
    return (
      base: endpoint.replace(path: '', query: null, fragment: null),
      token: token
    );
  }

  Future<List<ReviewRequestStatus>> list() async {
    try {
      final context = await _context();
      final response = await _client.get(
        context.base.resolve('/review-requests'),
        headers: {'authorization': 'Bearer ${context.token}'},
      ).timeout(const Duration(seconds: 20));
      _check(response);
      final body = jsonDecode(response.body);
      if (body is! Map<String, dynamic> || body['items'] is! List) {
        throw const FormatException('Review request list is invalid.');
      }
      return List.unmodifiable((body['items'] as List).map((item) =>
          ReviewRequestStatus.fromJson(item as Map<String, dynamic>)));
    } on TimeoutException {
      throw const ReviewRequestException(
          'The review service took too long to respond. Try again.');
    } on http.ClientException {
      throw const ReviewRequestException(
          'Unable to reach the review service. Check your connection.');
    } on FormatException {
      throw const ReviewRequestException(
          'The review service response is invalid.');
    }
  }

  Future<List<Map<String, dynamic>>> feedback() async {
    try {
      final context = await _context();
      final response = await _client.get(
        context.base.resolve('/feedback'),
        headers: {'authorization': 'Bearer ${context.token}'},
      ).timeout(const Duration(seconds: 20));
      _check(response);
      final body = jsonDecode(response.body);
      if (body is! Map<String, dynamic> || body['items'] is! List) {
        throw const FormatException('Doctor feedback is invalid.');
      }
      return List.unmodifiable(
          (body['items'] as List).cast<Map<String, dynamic>>());
    } on TimeoutException {
      throw const ReviewRequestException(
          'The review service took too long to respond. Try again.');
    } on http.ClientException {
      throw const ReviewRequestException(
          'Unable to reach the review service. Check your connection.');
    } on FormatException {
      throw const ReviewRequestException(
          'The review service response is invalid.');
    }
  }

  Future<ReviewRequestStatus> request(String screeningId,
      {String? preferredDoctorDirectoryId}) async {
    try {
      final context = await _context();
      final response = await _client
          .post(
            context.base.resolve('/screenings/$screeningId/review-request'),
            headers: {
              'authorization': 'Bearer ${context.token}',
              'content-type': 'application/json',
            },
            body: jsonEncode({
              'consent_to_share': true,
              if (preferredDoctorDirectoryId != null)
                'preferred_doctor_directory_id': preferredDoctorDirectoryId,
            }),
          )
          .timeout(const Duration(seconds: 20));
      _check(response);
      return ReviewRequestStatus.fromJson(
          jsonDecode(response.body) as Map<String, dynamic>);
    } on TimeoutException {
      throw const ReviewRequestException(
          'The review service took too long to respond. Try again.');
    } on http.ClientException {
      throw const ReviewRequestException(
          'Unable to reach the review service. Check your connection.');
    } on FormatException {
      throw const ReviewRequestException(
          'The review service response is invalid.');
    }
  }

  void _check(http.Response response) {
    if (response.statusCode >= 200 && response.statusCode < 300) return;
    final message = switch (response.statusCode) {
      401 || 403 => 'Your account is not authorized. Sign in again.',
      402 => 'Payment is required to assign this review.',
      404 =>
        'This screening or selected Doctor is no longer eligible. Refresh and try again.',
      409 => 'A review request already exists for this screening.',
      _ => 'Review service is temporarily unavailable. Try again.',
    };
    throw ReviewRequestException(message, statusCode: response.statusCode);
  }

  void close() {
    if (_ownsClient) _client.close();
  }
}
