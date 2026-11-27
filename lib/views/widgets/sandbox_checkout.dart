import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../services/care_service.dart';

String sandboxPrice(int minor) =>
    'BDT ${minor ~/ 100}.${(minor % 100).toString().padLeft(2, '0')}';

Future<String?> openSandboxCheckout(
  BuildContext context,
  CareService service, {
  required String targetId,
  required int amountMinor,
  String? doctorDirectoryId,
}) async {
  final confirmed = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      title: const Text('Sandbox checkout'),
      content: Text(
          'Open SSLCommerz to test payment of ${sandboxPrice(amountMinor)}. '
          'Use sandbox payment details.'),
      actions: [
        TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Cancel')),
        FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text('Open checkout')),
      ],
    ),
  );
  if (confirmed != true || !context.mounted) return null;
  final checkout = await service.startSandboxCheckout(
    targetId: targetId,
    doctorDirectoryId: doctorDirectoryId,
    amountMinor: amountMinor,
  );
  if (!context.mounted) return null;
  if (checkout['state'] == 'open') {
    final link = checkout['checkout_url'];
    final uri = link is String ? Uri.tryParse(link) : null;
    if (uri == null ||
        uri.scheme != 'https' ||
        uri.userInfo.isNotEmpty ||
        uri.port != 443 ||
        uri.hasFragment ||
        !{'sandbox.sslcommerz.com', 'sandbox-gw.sslcommerz.com'}
            .contains(uri.host) ||
        !await launchUrl(uri, mode: LaunchMode.externalApplication)) {
      throw const CareException('The sandbox checkout could not be opened.');
    }
    return 'Return to this case after paying and refresh its status.';
  }
  return switch (checkout['state']) {
    'paid' => 'Sandbox payment verified. Refresh this case.',
    'review_required' =>
      'Payment received for manual review. The request is on hold.',
    'creating' =>
      'Checkout is awaiting a gateway session. Refresh the case before retrying.',
    _ => 'Sandbox checkout is unavailable.',
  };
}
