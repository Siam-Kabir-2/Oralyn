import 'dart:async';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../services/care_service.dart';
import 'common/page_layout.dart';
import '../../core/theme/app_tokens.dart';
import '../../core/theme/app_colors.dart';

String sandboxPrice(int minor) =>
    'BDT ${minor ~/ 100}.${(minor % 100).toString().padLeft(2, '0')}';

Future<bool> openSandboxCheckout(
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
  if (confirmed != true || !context.mounted) return false;
  final receipt = await service.startSandboxCheckout(
    targetId: targetId,
    doctorDirectoryId: doctorDirectoryId,
    amountMinor: amountMinor,
  );
  if (!context.mounted) return false;
  await Navigator.of(context).push<void>(MaterialPageRoute(
    builder: (_) => SandboxCheckoutScreen(
      receipt: receipt,
      readReceipt: service.sandboxCheckoutStatus,
    ),
  ));
  return true;
}

Future<bool> _launchHostedCheckout(Uri uri) =>
    launchUrl(uri, mode: LaunchMode.externalApplication);

class SandboxCheckoutScreen extends StatefulWidget {
  const SandboxCheckoutScreen({
    super.key,
    required this.receipt,
    required this.readReceipt,
    this.launchCheckout = _launchHostedCheckout,
  });

  final SandboxCheckoutReceipt receipt;
  final Future<SandboxCheckoutReceipt> Function(String) readReceipt;
  final Future<bool> Function(Uri) launchCheckout;

  @override
  State<SandboxCheckoutScreen> createState() => _SandboxCheckoutScreenState();
}

class _SandboxCheckoutScreenState extends State<SandboxCheckoutScreen>
    with WidgetsBindingObserver {
  static const _pollInterval = Duration(seconds: 3);
  static const _scheduledChecks = 5;

  late SandboxCheckoutReceipt _receipt = widget.receipt;
  Timer? _timer;
  int _checksLeft = 0;
  bool _foreground = true;
  bool _checking = false;
  bool _opening = false;
  bool _receiptUnavailable = false;
  String? _statusError;
  String? _launchError;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_foreground) return;
      if (_receipt.checkoutUri != null) {
        unawaited(_openGateway());
      } else {
        _startChecks();
      }
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _foreground = state == AppLifecycleState.resumed;
    if (_foreground) {
      _startChecks();
    } else {
      _timer?.cancel();
    }
  }

  void _startChecks() {
    if (!_receipt.awaitingVerification || _receiptUnavailable) return;
    _checksLeft = _scheduledChecks;
    unawaited(_checkStatus());
  }

  Future<void> _checkStatus() async {
    if (_checking || !_foreground || _receiptUnavailable) return;
    _timer?.cancel();
    setState(() {
      _checking = true;
      _statusError = null;
    });
    try {
      final receipt = await widget.readReceipt(_receipt.id);
      if (!mounted) return;
      if (receipt.amountMinor != _receipt.amountMinor) {
        throw const CareException('The sandbox checkout amount changed.');
      }
      setState(() {
        _receipt = receipt;
        if (!_receipt.awaitingVerification) _launchError = null;
      });
    } on CareException catch (failure) {
      if (!mounted) return;
      setState(() {
        _receiptUnavailable =
            const [401, 403, 404].contains(failure.statusCode);
        _statusError = failure.message;
      });
    } finally {
      if (mounted) {
        setState(() => _checking = false);
        if (_foreground &&
            !_receiptUnavailable &&
            _receipt.awaitingVerification &&
            _checksLeft > 0) {
          _checksLeft--;
          _timer = Timer(_pollInterval, _checkStatus);
        }
      }
    }
  }

  Future<void> _openGateway() async {
    final uri = _receipt.checkoutUri;
    if (_opening || _receiptUnavailable || uri == null) return;
    setState(() {
      _opening = true;
      _launchError = null;
    });
    try {
      if (!await widget.launchCheckout(uri)) {
        throw const CareException('The sandbox checkout could not be opened.');
      }
    } catch (_) {
      if (mounted && _receipt.awaitingVerification) {
        setState(
            () => _launchError = 'The sandbox checkout could not be opened.');
      }
    } finally {
      if (mounted) {
        setState(() => _opening = false);
        if (_foreground) _startChecks();
      }
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final status = switch (_receipt.state) {
      SandboxCheckoutState.creating => 'Waiting for the sandbox checkout link.',
      SandboxCheckoutState.open => _receipt.checkoutUri == null
          ? 'Waiting for verification. The hosted checkout link is unavailable.'
          : 'Waiting for sandbox payment verification.',
      SandboxCheckoutState.paid => 'Sandbox payment verified.',
      SandboxCheckoutState.reviewRequired =>
        'Payment received for manual review. The request is on hold.',
    };
    final paid = _receipt.state == SandboxCheckoutState.paid;
    final type = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Sandbox payment')),
      body: PageList(
        maxWidth: 520,
        children: [
          if (!_receiptUnavailable) ...[
            Card(
              color: paid ? AppColors.successSoft : AppColors.surface,
              child: Padding(
                padding: const EdgeInsets.all(AppSpace.medium),
                child: Semantics(
                  liveRegion: true,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(children: [
                        Icon(
                            paid
                                ? Icons.task_alt_rounded
                                : Icons.receipt_long_outlined,
                            color: paid
                                ? AppColors.success
                                : AppColors.primaryDark,
                            size: 24),
                        const SizedBox(width: AppSpace.small),
                        Expanded(
                            child: Text(status,
                                style: type.titleMedium?.copyWith(
                                    color: paid
                                        ? AppColors.success
                                        : AppColors.primaryDark))),
                      ]),
                      const SizedBox(height: AppSpace.gap),
                      Text(sandboxPrice(_receipt.amountMinor),
                          style: type.headlineMedium),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: AppSpace.gap),
            if (_receipt.state == SandboxCheckoutState.open &&
                _receipt.checkoutUri != null) ...[
              const SizedBox(height: AppSpace.small),
              FilledButton(
                onPressed: _opening ? null : _openGateway,
                child:
                    Text(_opening ? 'Opening SSLCommerz…' : 'Open SSLCommerz'),
              ),
              const SizedBox(height: AppSpace.small),
              Text('Return to Oralyn to see the verified status.',
                  textAlign: TextAlign.center, style: type.bodySmall),
              const SizedBox(height: AppSpace.gap),
            ],
            if (_receipt.awaitingVerification ||
                _receipt.state == SandboxCheckoutState.reviewRequired)
              OutlinedButton(
                onPressed: _checking ? null : _checkStatus,
                child: Text(_checking ? 'Checking…' : 'Check payment status'),
              ),
          ],
          if (_statusError != null ||
              (!_receiptUnavailable && _launchError != null))
            Semantics(
                liveRegion: true,
                child: Text(_statusError ?? _launchError!,
                    style: const TextStyle(color: AppColors.danger))),
          Padding(
            padding: const EdgeInsets.only(top: AppSpace.small),
            child: paid
                ? FilledButton(
                    onPressed: () => Navigator.of(context).maybePop(),
                    child: const Text('Back to case'),
                  )
                : TextButton(
                    onPressed: () => Navigator.of(context).maybePop(),
                    child: const Text('Back to case'),
                  ),
          ),
        ],
      ),
    );
  }
}
