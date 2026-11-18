import 'package:flutter/material.dart';
import '../../../core/theme/app_colors.dart';
import '../../../services/doctor_case_service.dart';

class DoctorEarningsScreen extends StatefulWidget {
  const DoctorEarningsScreen({super.key, this.caseService});
  final DoctorCaseService? caseService;

  @override
  State<DoctorEarningsScreen> createState() => _DoctorEarningsScreenState();
}

class _DoctorEarningsScreenState extends State<DoctorEarningsScreen> {
  late final DoctorCaseService _service = widget.caseService ?? DoctorCaseService();
  late Future<Map<String, dynamic>> _balanceFuture;
  late Future<List<Map<String, dynamic>>> _historyFuture;

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  @override
  void dispose() {
    if (widget.caseService == null) _service.close();
    super.dispose();
  }

  void _loadData() {
    setState(() {
      _balanceFuture = _service.payoutBalance();
      _historyFuture = _service.withdrawalHistory();
    });
  }

  void _openWithdrawalSheet(double availableBalance) {
    if (availableBalance <= 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('You have no available due balance to withdraw at this time.'),
          backgroundColor: AppColors.ink,
        ),
      );
      return;
    }

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => _WithdrawalRequestSheet(
        service: _service,
        availableBalance: availableBalance,
        onSuccess: () {
          Navigator.pop(ctx);
          _loadData();
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Withdrawal request sent to Admin. Admin will verify and mark as paid.'),
              backgroundColor: AppColors.success,
            ),
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: const Text('My Earnings & Payouts'),
        backgroundColor: Colors.white,
        foregroundColor: AppColors.ink,
        elevation: 0,
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh_rounded),
            tooltip: 'Refresh earnings',
            onPressed: _loadData,
          ),
        ],
      ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () async => _loadData(),
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 20, 20, 36),
            children: [
              Text(
                'CLINICAL EARNINGS (80% SHARE)',
                style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      color: AppColors.teal,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 1.5,
                    ),
              ),
              const SizedBox(height: 6),
              Text(
                'Financial Overview',
                style: Theme.of(context).textTheme.headlineMedium,
              ),
              const SizedBox(height: 18),

              // Balance Card
              FutureBuilder<Map<String, dynamic>>(
                future: _balanceFuture,
                builder: (context, snapshot) {
                  if (snapshot.connectionState == ConnectionState.waiting) {
                    return Container(
                      height: 180,
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: const Center(child: CircularProgressIndicator()),
                    );
                  }

                  final data = snapshot.data ?? {};
                  final totalEarned = (data['total_earned'] as num?)?.toDouble() ?? 0.0;
                  final totalWithdrawn = (data['total_withdrawn'] as num?)?.toDouble() ?? 0.0;
                  final pendingWithdrawn = (data['pending_withdrawn'] as num?)?.toDouble() ?? 0.0;
                  final availableBalance = (data['available_balance'] as num?)?.toDouble() ?? 0.0;
                  final dueAmount = (data['due_amount'] as num?)?.toDouble() ?? 0.0;

                  return Column(
                    children: [
                      // Dark Teal Gradient Card
                      Container(
                        padding: const EdgeInsets.all(22),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(24),
                          gradient: const LinearGradient(
                            colors: [AppColors.ink, AppColors.inkLight],
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                const Text(
                                  'Available for Withdrawal',
                                  style: TextStyle(color: Color(0xFFD4E7E3), fontSize: 13),
                                ),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                  decoration: BoxDecoration(
                                    color: Colors.white.withValues(alpha: 0.15),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: const Text(
                                    '80% Consult Split',
                                    style: TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Text(
                              '৳${availableBalance.toStringAsFixed(2)} BDT',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 32,
                                fontWeight: FontWeight.w800,
                                letterSpacing: -0.5,
                              ),
                            ),
                            const SizedBox(height: 16),
                            const Divider(color: Colors.white24, height: 1),
                            const SizedBox(height: 14),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                _BalanceStat(label: 'Total Earned', value: '৳${totalEarned.toStringAsFixed(2)}'),
                                _BalanceStat(label: 'Paid to You', value: '৳${totalWithdrawn.toStringAsFixed(2)}'),
                                _BalanceStat(label: 'Pending Admin', value: '৳${pendingWithdrawn.toStringAsFixed(2)}'),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),

                      // Request Withdrawal Action Button
                      SizedBox(
                        width: double.infinity,
                        height: 50,
                        child: ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: availableBalance > 0 ? AppColors.teal : Colors.grey.shade400,
                            foregroundColor: Colors.white,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                            elevation: 0,
                          ),
                          onPressed: () => _openWithdrawalSheet(availableBalance),
                          icon: const Icon(Icons.arrow_upward_rounded),
                          label: Text(
                            availableBalance > 0 ? 'Send Withdrawal Request' : 'No Balance Due',
                            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                          ),
                        ),
                      ),
                    ],
                  );
                },
              ),

              const SizedBox(height: 32),

              // Withdrawal Requests History Section
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'Withdrawal Requests',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  const Text(
                    'bKash / Nagad / Bank',
                    style: TextStyle(fontSize: 12, color: AppColors.secondaryText),
                  ),
                ],
              ),
              const SizedBox(height: 12),

              FutureBuilder<List<Map<String, dynamic>>>(
                future: _historyFuture,
                builder: (context, snapshot) {
                  if (snapshot.connectionState == ConnectionState.waiting) {
                    return const Center(child: Padding(padding: EdgeInsets.all(32), child: CircularProgressIndicator()));
                  }

                  final list = snapshot.data ?? [];
                  if (list.isEmpty) {
                    return Container(
                      padding: const EdgeInsets.all(28),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: AppColors.divider),
                      ),
                      child: const Column(
                        children: [
                          Icon(Icons.receipt_long_outlined, size: 40, color: AppColors.secondaryText),
                          SizedBox(height: 10),
                          Text(
                            'No withdrawal requests yet',
                            style: TextStyle(fontWeight: FontWeight.w600, color: AppColors.ink),
                          ),
                          SizedBox(height: 4),
                          Text(
                            'Your earnings from consultations will appear here once requested.',
                            textAlign: TextAlign.center,
                            style: TextStyle(fontSize: 12, color: AppColors.secondaryText),
                          ),
                        ],
                      ),
                    );
                  }

                  return Column(
                    children: list.map((item) => _WithdrawalHistoryCard(item: item)).toList(),
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _BalanceStat extends StatelessWidget {
  const _BalanceStat({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: const TextStyle(color: Color(0xFFB5D4CD), fontSize: 11)),
        const SizedBox(height: 3),
        Text(value, style: const TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.w700)),
      ],
    );
  }
}

class _WithdrawalHistoryCard extends StatelessWidget {
  const _WithdrawalHistoryCard({required this.item});
  final Map<String, dynamic> item;

  @override
  Widget build(BuildContext context) {
    final status = (item['status'] as String? ?? 'pending').toLowerCase();
    final amount = (item['amount'] as num?)?.toDouble() ?? 0.0;
    final method = (item['payment_method'] as String? ?? 'bkash').toUpperCase();
    final requestedAt = item['requested_at'] as String? ?? '';
    final ref = item['transaction_reference'] as String?;
    final details = item['account_details'] as Map<String, dynamic>? ?? {};

    String accountDisplay = details['phone_number'] as String? ?? '';
    if (method == 'BANK') {
      final bankName = details['bank_name'] ?? '';
      final accNo = details['account_number'] ?? '';
      accountDisplay = '$bankName A/C $accNo';
    }

    Color statusColor;
    Color statusBg;
    String statusText;
    IconData statusIcon;

    if (status == 'paid' || status == 'resolved') {
      statusColor = AppColors.success;
      statusBg = AppColors.successSoft;
      statusText = 'Paid';
      statusIcon = Icons.check_circle_rounded;
    } else if (status == 'rejected') {
      statusColor = AppColors.danger;
      statusBg = AppColors.dangerSoft;
      statusText = 'Rejected';
      statusIcon = Icons.cancel_rounded;
    } else {
      statusColor = AppColors.warning;
      statusBg = AppColors.warningSoft;
      statusText = 'Pending Admin Action';
      statusIcon = Icons.access_time_rounded;
    }

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.divider),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                '৳${amount.toStringAsFixed(2)} BDT',
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: AppColors.ink),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(color: statusBg, borderRadius: BorderRadius.circular(20)),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(statusIcon, size: 13, color: statusColor),
                    const SizedBox(width: 4),
                    Text(
                      statusText,
                      style: TextStyle(color: statusColor, fontSize: 11, fontWeight: FontWeight.w700),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                decoration: BoxDecoration(
                  color: AppColors.mint,
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  method,
                  style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: AppColors.ink),
                ),
              ),
              const SizedBox(width: 8),
              if (accountDisplay.isNotEmpty)
                Text(
                  accountDisplay,
                  style: const TextStyle(fontSize: 12, color: AppColors.secondaryText, fontWeight: FontWeight.w500),
                ),
            ],
          ),
          if (ref != null && ref.isNotEmpty) ...[
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                color: const Color(0xFFF0FDF4),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: const Color(0xFFBBF7D0)),
              ),
              child: Text(
                'TrxID / Ref: $ref',
                style: const TextStyle(
                  fontSize: 11,
                  fontFamily: 'monospace',
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF166534),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _WithdrawalRequestSheet extends StatefulWidget {
  const _WithdrawalRequestSheet({
    required this.service,
    required this.availableBalance,
    required this.onSuccess,
  });

  final DoctorCaseService service;
  final double availableBalance;
  final VoidCallback onSuccess;

  @override
  State<_WithdrawalRequestSheet> createState() => _WithdrawalRequestSheetState();
}

class _WithdrawalRequestSheetState extends State<_WithdrawalRequestSheet> {
  final _formKey = GlobalKey<FormState>();
  final _amountController = TextEditingController();
  final _phoneController = TextEditingController();
  final _bankNameController = TextEditingController();
  final _branchController = TextEditingController();
  final _accNoController = TextEditingController();
  final _accNameController = TextEditingController();
  final _notesController = TextEditingController();

  String _method = 'bkash';
  bool _submitting = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _amountController.text = widget.availableBalance.toStringAsFixed(0);
  }

  @override
  void dispose() {
    _amountController.dispose();
    _phoneController.dispose();
    _bankNameController.dispose();
    _branchController.dispose();
    _accNoController.dispose();
    _accNameController.dispose();
    _notesController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    final amount = double.tryParse(_amountController.text.trim()) ?? 0.0;
    if (amount <= 0 || amount > widget.availableBalance) {
      setState(() => _error = 'Amount must be between ৳1 and ৳${widget.availableBalance}');
      return;
    }

    setState(() {
      _submitting = true;
      _error = null;
    });

    final Map<String, dynamic> accountDetails = _method == 'bank'
        ? {
            'bank_name': _bankNameController.text.trim(),
            'branch_name': _branchController.text.trim(),
            'account_number': _accNoController.text.trim(),
            'account_name': _accNameController.text.trim(),
          }
        : {
            'phone_number': _phoneController.text.trim(),
          };

    try {
      await widget.service.requestWithdrawal(
        amount: amount,
        paymentMethod: _method,
        accountDetails: accountDetails,
        notes: _notesController.text.trim(),
      );
      widget.onSuccess();
    } on DoctorCaseException catch (e) {
      setState(() => _error = e.message);
    } catch (e) {
      setState(() => _error = 'Failed to submit request: $e');
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(
        left: 20,
        right: 20,
        top: 24,
        bottom: MediaQuery.of(context).viewInsets.bottom + 28,
      ),
      child: Form(
        key: _formKey,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Request Withdrawal',
                    style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: AppColors.ink),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close),
                    onPressed: () => Navigator.pop(context),
                  ),
                ],
              ),
              Text(
                'Available due balance: ৳${widget.availableBalance.toStringAsFixed(2)} BDT',
                style: const TextStyle(fontSize: 13, color: AppColors.teal, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 18),

              if (_error != null)
                Container(
                  padding: const EdgeInsets.all(12),
                  margin: const EdgeInsets.only(bottom: 14),
                  decoration: BoxDecoration(
                    color: AppColors.dangerSoft,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(_error!, style: const TextStyle(color: AppColors.danger, fontSize: 13)),
                ),

              // Payment Method Choice
              const Text('Payment Method', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                children: [
                  _methodChip('bkash', 'bKash'),
                  _methodChip('nagad', 'Nagad'),
                  _methodChip('rocket', 'Rocket'),
                  _methodChip('bank', 'Bank Transfer'),
                ],
              ),
              const SizedBox(height: 18),

              // Amount Input
              TextFormField(
                controller: _amountController,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: InputDecoration(
                  labelText: 'Withdrawal Amount (BDT)',
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  prefixText: '৳ ',
                ),
                validator: (val) {
                  final numVal = double.tryParse(val ?? '');
                  if (numVal == null || numVal <= 0) return 'Enter a valid amount';
                  if (numVal > widget.availableBalance) return 'Exceeds available balance';
                  return null;
                },
              ),
              const SizedBox(height: 14),

              if (_method == 'bank') ...[
                TextFormField(
                  controller: _bankNameController,
                  decoration: InputDecoration(
                    labelText: 'Bank Name',
                    hintText: 'e.g. Dutch Bangla Bank, City Bank',
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  validator: (v) => v == null || v.isEmpty ? 'Required' : null,
                ),
                const SizedBox(height: 10),
                TextFormField(
                  controller: _branchController,
                  decoration: InputDecoration(
                    labelText: 'Branch Name',
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  validator: (v) => v == null || v.isEmpty ? 'Required' : null,
                ),
                const SizedBox(height: 10),
                TextFormField(
                  controller: _accNoController,
                  decoration: InputDecoration(
                    labelText: 'Account Number',
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  validator: (v) => v == null || v.isEmpty ? 'Required' : null,
                ),
                const SizedBox(height: 10),
                TextFormField(
                  controller: _accNameController,
                  decoration: InputDecoration(
                    labelText: 'Account Holder Name',
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  validator: (v) => v == null || v.isEmpty ? 'Required' : null,
                ),
              ] else ...[
                TextFormField(
                  controller: _phoneController,
                  keyboardType: TextInputType.phone,
                  decoration: InputDecoration(
                    labelText: '${_method.toUpperCase()} Mobile Number',
                    hintText: '01XXXXXXXXX',
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  validator: (v) => v == null || v.isEmpty ? 'Mobile number required' : null,
                ),
              ],
              const SizedBox(height: 14),

              TextFormField(
                controller: _notesController,
                decoration: InputDecoration(
                  labelText: 'Remarks / Notes (Optional)',
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                ),
              ),
              const SizedBox(height: 22),

              SizedBox(
                width: double.infinity,
                height: 50,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.teal,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: _submitting ? null : _submit,
                  child: _submitting
                      ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                      : const Text('Send Withdrawal Request to Admin', style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _methodChip(String key, String label) {
    final selected = _method == key;
    return ChoiceChip(
      label: Text(label),
      selected: selected,
      selectedColor: AppColors.mint,
      labelStyle: TextStyle(
        color: selected ? AppColors.ink : AppColors.secondaryText,
        fontWeight: selected ? FontWeight.w800 : FontWeight.w500,
        fontSize: 12,
      ),
      onSelected: (val) {
        if (val) setState(() => _method = key);
      },
    );
  }
}
