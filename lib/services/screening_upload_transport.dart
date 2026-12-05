import 'dart:convert';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

const directScreeningThreshold = 4000000;

/// On servers without the optional direct upload endpoint, use multipart.
Future<http.Response?> submitDirectScreening({
  required http.Client client,
  required Uri base,
  required String token,
  required Uint8List bytes,
  required Duration timeout,
  String? idempotencyKey,
}) async {
  Future<http.Response> send(http.Request request) {
    request.followRedirects = false;
    return client.send(request).then(http.Response.fromStream).timeout(timeout);
  }

  http.Request jsonRequest(String path, Map<String, Object> data) =>
      http.Request(
          'POST', base.replace(path: path, query: null, fragment: null))
        ..headers['authorization'] = 'Bearer $token'
        ..headers['content-type'] = 'application/json'
        ..body = jsonEncode(data);

  final grant = await send(jsonRequest('/screenings/uploads', {
    'byte_size': bytes.lengthInBytes,
    if (idempotencyKey != null) 'idempotency_key': idempotencyKey,
  }));
  if (grant.statusCode == 404) return null;
  if (grant.statusCode != 200) return grant;
  final data = jsonDecode(grant.body);
  if (data is! Map<String, dynamic>) {
    throw const FormatException('Invalid private upload response.');
  }
  if (idempotencyKey != null && data['saved'] is Map<String, dynamic>) {
    return http.Response(jsonEncode(data['saved']), 200);
  }

  final rawUrl = data['upload_url'];
  final ticket = data['ticket'];
  final url = rawUrl is String ? Uri.tryParse(rawUrl) : null;
  if (url == null ||
      url.scheme != 'https' ||
      url.host.isEmpty ||
      url.userInfo.isNotEmpty ||
      url.hasFragment ||
      !url.path.startsWith(
          '/storage/v1/object/upload/sign/screening-upload-staging/') ||
      (url.queryParameters['token'] ?? '').isEmpty ||
      ticket is! String ||
      ticket.isEmpty) {
    throw const FormatException('Invalid private upload grant.');
  }
  final upload = await send(http.Request('PUT', url)
    ..headers['content-type'] = 'application/octet-stream'
    ..bodyBytes = bytes);
  if (upload.statusCode != 200 && upload.statusCode != 201) return upload;
  return send(jsonRequest('/screenings/uploads/complete', {'ticket': ticket}));
}
