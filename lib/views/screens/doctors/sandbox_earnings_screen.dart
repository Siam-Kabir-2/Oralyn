import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/utils/request_id.dart';
import '../../../services/care_service.dart';
import '../../widgets/sandbox_checkout.dart';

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
            final requests = (data['requests'] as List<dynamic>)
                .cast<Map<String, dynamic>>();
            return ListView(
              padding: const EdgeInsets.all(20),
              children: [
                const Text('Use test credits to try the withdrawal process.'),
                const SizedBox(height: 16),
                for (final item in const {
                  'earned_minor': 'Total earned',
                  'available_minor': 'Available',
                  'pending_minor': 'Pending',
                  'approved_minor': 'Approved in sandbox',
                }.entries)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(item.value),
                    trailing: Text(sandboxPrice(data[item.key] as int)),
                  ),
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
                Text('Recent requests',
                    style: Theme.of(context).textTheme.titleMedium),
                if (requests.isEmpty) const Text('No withdrawal requests yet.'),
                for (final request in requests)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(sandboxPrice(request['amount_minor'] as int)),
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
