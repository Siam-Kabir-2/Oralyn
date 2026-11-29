import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/utils/request_id.dart';
import '../../../services/care_service.dart';
import '../../widgets/sandbox_checkout.dart';
import '../../widgets/common/page_layout.dart';
import '../../../core/theme/app_tokens.dart';
import '../../../core/theme/app_colors.dart';
import '../../widgets/common/app_components.dart';

class SandboxEarningsScreen extends StatefulWidget {
  const SandboxEarningsScreen({super.key});

  @override
  State<SandboxEarningsScreen> createState() => _SandboxEarningsScreenState();
}

class _SandboxEarningsScreenState extends State<SandboxEarningsScreen> {
  final _service = CareService();
  final _amount = TextEditingController();
  final _requestIds = <int, String>{};
  late Future<Map<String, dynamic>> _earnings = _service.sandboxEarnings();
  bool _saving = false;
  String? _error;
  String? _message;

  @override
  void dispose() {
    _amount.dispose();
    _service.close();
    super.dispose();
  }

  Future<void> _submit(int available) async {
    if (_saving) return;
    final match =
        RegExp(r'^(\d{1,6})(?:\.(\d{1,2}))?$').firstMatch(_amount.text.trim());
    final amount = match == null
        ? 0
        : int.parse(match[1]!) * 100 +
            int.parse((match[2] ?? '').padRight(2, '0'));
    if (amount < 1000 || amount > 50000000 || amount > available) {
      setState(() {
        _message = null;
        _error = 'Enter at least BDT 10 within your available sandbox balance.';
      });
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
      _message = null;
    });
    try {
      await _service.requestSandboxWithdrawal(
        _requestIds.putIfAbsent(amount, newClientRequestId),
        amount,
      );
      if (!mounted) return;
      _requestIds.remove(amount);
      _amount.clear();
      setState(() {
        _message = 'Sandbox withdrawal request recorded.';
        _earnings = _service.sandboxEarnings();
      });
    } on CareException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Sandbox earnings')),
        body: FutureBuilder<Map<String, dynamic>>(
          future: _earnings,
          builder: (context, snapshot) {
            if (snapshot.connectionState != ConnectionState.done) {
              return const Center(child: CircularProgressIndicator());
            }
            final data = snapshot.data;
            if (data == null) {
              final error = snapshot.error;
              return Center(
                child: TextButton(
                  onPressed: () =>
                      setState(() => _earnings = _service.sandboxEarnings()),
                  child: Text(error is CareException
                      ? '${error.message} Try again'
                      : 'Unable to load sandbox earnings. Try again'),
                ),
              );
            }
            final available = data['available_minor'] as int;
            final type = Theme.of(context).textTheme;
            final requests = (data['requests'] as List<dynamic>)
                .cast<Map<String, dynamic>>();
            return PageList(
              maxWidth: 520,
              children: [
                Card(
                  color: AppColors.illustrationWash,
                  child: Padding(
                    padding: const EdgeInsets.all(AppSpace.medium),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(children: [
                          const PageGlyph(
                              icon: Icons.account_balance_wallet_outlined,
                              size: 36),
                          const SizedBox(width: AppSpace.small),
                          Expanded(
                              child: Text('Available sandbox balance',
                                  style: type.titleMedium?.copyWith(
                                      color: AppColors.primaryDark))),
                        ]),
                        const SizedBox(height: AppSpace.gap),
                        Text(sandboxPrice(available),
                            style: type.headlineMedium?.copyWith(
                              color: AppColors.brandNavy,
                              fontFeatures: const [
                                FontFeature.tabularFigures()
                              ],
                            )),
                        const SizedBox(height: AppSpace.micro),
                        Text('Use test credits to try the withdrawal process.',
                            style: type.bodySmall
                                ?.copyWith(color: AppColors.primaryDark)),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: AppSpace.section),
                const SectionHeader(title: 'Balance detail'),
                const SizedBox(height: AppSpace.small),
                Card(
                    child: Column(children: [
                  for (final (index, item) in const {
                    'earned_minor': 'Total earned',
                    'available_minor': 'Available',
                    'pending_minor': 'Pending',
                    'approved_minor': 'Approved in sandbox',
                  }.entries.indexed) ...[
                    if (index > 0)
                      const Divider(
                          height: 1,
                          indent: AppSpace.medium,
                          endIndent: AppSpace.medium),
                    Padding(
                      padding: const EdgeInsets.all(AppSpace.medium),
                      child: Row(children: [
                        Expanded(
                            child: Text(item.value, style: type.bodyMedium)),
                        const SizedBox(width: AppSpace.small),
                        Flexible(
                            child: Text(sandboxPrice(data[item.key] as int),
                                textAlign: TextAlign.end,
                                style: type.labelLarge?.copyWith(
                                    fontFeatures: const [
                                      FontFeature.tabularFigures()
                                    ]))),
                      ]),
                    ),
                  ],
                ])),
                const SizedBox(height: AppSpace.section),
                if (available >= 1000) ...[
                  TextField(
                    controller: _amount,
                    enabled: !_saving,
                    inputFormatters: [LengthLimitingTextInputFormatter(9)],
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration:
                        const InputDecoration(labelText: 'Amount in BDT'),
                  ),
                  const SizedBox(height: 12),
                  FilledButton(
                    onPressed: _saving ? null : () => _submit(available),
                    child: const Text('Request sandbox withdrawal'),
                  ),
                ],
                if (_error != null || _message != null)
                  Semantics(liveRegion: true, child: Text(_error ?? _message!)),
                const SizedBox(height: 20),
                const SectionHeader(title: 'Recent requests'),
                const SizedBox(height: AppSpace.small),
                if (requests.isEmpty)
                  const PageStateCard(
                    icon: Icons.receipt_long_outlined,
                    title: 'No withdrawal requests yet.',
                  ),
                for (final request in requests)
                  ListTile(
                    title: Text(sandboxPrice(request['amount_minor'] as int),
                        style: type.labelLarge),
                    subtitle: Text([
                      switch (request['state']) {
                        'approved' => 'Approved in sandbox',
                        'rejected' => 'Rejected',
                        _ => 'Pending',
                      },
                      if (request['reason'] case final String reason) reason,
                    ].join('\n')),
                  ),
              ],
            );
          },
        ),
      );
}
