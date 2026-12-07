import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';

import '../../core/utils/request_id.dart';
import '../../services/care_service.dart';
import 'sandbox_checkout.dart';
import 'common/page_layout.dart';
import 'common/paper_surface.dart';
import '../../core/theme/app_tokens.dart';
import '../../core/theme/app_colors.dart';
import 'common/app_components.dart';

class CaseDocumentsPanel extends StatefulWidget {
  const CaseDocumentsPanel({
    super.key,
    required this.screeningId,
    this.assignmentId,
  });

  final String screeningId;
  final String? assignmentId;

  @override
  State<CaseDocumentsPanel> createState() => _CaseDocumentsPanelState();
}

class _CaseDocumentsPanelState extends State<CaseDocumentsPanel> {
  final service = CareService();
  late Future<Map<String, dynamic>> documents =
      service.documents(widget.screeningId);
  String? downloading;
  String? error;
  bool checkingOut = false;

  void refresh() {
    setState(() {
      error = null;
      documents = service.documents(widget.screeningId);
    });
  }

  Future<void> openForm(bool prescription) async {
    final saved = await Navigator.of(context).push<bool>(MaterialPageRoute(
      builder: (_) => CareFormScreen(
        assignmentId: widget.assignmentId!,
        prescription: prescription,
      ),
    ));
    if (mounted && saved == true) refresh();
  }

  Future<void> download(CarePdfKind kind, String id) async {
    if (downloading != null) return;
    setState(() {
      downloading = id;
      error = null;
    });
    try {
      final bytes = await service.download(kind, id);
      if (!mounted) return;
      final output = await FilePicker.saveFile(
        fileName: 'oralyn-${kind.path}-$id.pdf',
        mimeType: 'application/pdf',
        bytes: bytes,
      );
      if (mounted && output != null) {
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text('PDF saved.')));
      }
    } on CareException catch (failure) {
      if (mounted) setState(() => error = failure.message);
    } catch (_) {
      if (mounted) setState(() => error = 'Unable to save the PDF. Try again.');
    } finally {
      if (mounted) setState(() => downloading = null);
    }
  }

  Widget downloadButton(CarePdfKind kind, String id, String label) => Align(
        alignment: Alignment.centerLeft,
        child: OutlinedButton.icon(
          icon: const Icon(Icons.download_outlined, size: 18),
          onPressed: downloading == null ? () => download(kind, id) : null,
          label: Text(downloading == id ? 'Preparing PDF…' : label),
        ),
      );

  Future<void> payForLabOrder(String id, int amountMinor) async {
    if (checkingOut) return;
    setState(() {
      checkingOut = true;
      error = null;
    });
    try {
      final opened = await openSandboxCheckout(context, service,
          targetId: id, amountMinor: amountMinor);
      if (mounted && opened) refresh();
    } on CareException catch (failure) {
      if (mounted) setState(() => error = failure.message);
    } catch (_) {
      if (mounted) setState(() => error = 'Unable to open sandbox checkout.');
    } finally {
      if (mounted) setState(() => checkingOut = false);
    }
  }

  Widget orderCard(Map<String, dynamic> order) {
    final price = order['checkout_amount_minor'];
    final paymentDue = price is int && order['paid_at'] == null;
    final status = switch (order['status']) {
      'ordered' => 'Ordered',
      'in_progress' => 'In progress',
      'reported' => 'Report ready',
      _ => 'Status unavailable',
    };
    return _CareDocumentCard(
      icon: Icons.science_outlined,
      title: order['facility_name'] as String,
      metadata: paymentDue ? 'Awaiting payment' : status,
      children: [
        for (final test in order['tests'] as List) Text(test['name'] as String),
        if (paymentDue && widget.assignmentId == null)
          OutlinedButton.icon(
            icon: const Icon(Icons.payment_outlined, size: 18),
            onPressed: checkingOut
                ? null
                : () => payForLabOrder(order['id'] as String, price),
            label: Text('Sandbox checkout · ${sandboxPrice(price)}'),
          ),
        if (order['status'] == 'reported') ...[
          Text('Findings\n${order['report_findings']}'),
          Text('Summary\n${order['report_summary']}'),
          downloadButton(
              CarePdfKind.labReport, order['id'] as String, 'Save report PDF'),
        ],
      ],
    );
  }

  Widget prescriptionCard(Map<String, dynamic> item) => _CareDocumentCard(
        icon: Icons.description_outlined,
        title: 'Prescription',
        metadata: item['doctor_name'] as String,
        children: [
          Text(item['diagnosis'] as String),
          for (final medicine in item['medications'] as List)
            Text('${medicine['name']}\n${medicine['directions']}'),
          if (item['advice'] != null) Text('Care advice\n${item['advice']}'),
          if (item['follow_up'] != null)
            Text('Follow-up\n${item['follow_up']}'),
          downloadButton(CarePdfKind.prescription, item['id'] as String,
              'Save prescription PDF'),
        ],
      );

  @override
  void dispose() {
    service.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const SizedBox(height: AppSpace.gap),
          const Divider(),
          Row(children: [
            Expanded(
                child: Text(
                    widget.assignmentId == null
                        ? 'Lab orders and prescriptions'
                        : 'Care plan',
                    style: Theme.of(context).textTheme.titleMedium)),
            IconButton(
                tooltip: 'Refresh care documents',
                icon: const Icon(Icons.refresh),
                onPressed: refresh),
          ]),
          if (widget.assignmentId != null)
            Padding(
              padding: const EdgeInsets.only(bottom: AppSpace.small),
              child: Wrap(
                spacing: AppSpace.small,
                runSpacing: AppSpace.small,
                children: [
                  FilledButton.tonalIcon(
                    onPressed: () => openForm(true),
                    icon: const Icon(Icons.description_outlined),
                    label: const Text('Write prescription'),
                  ),
                  OutlinedButton.icon(
                    onPressed: () => openForm(false),
                    icon: const Icon(Icons.science_outlined),
                    label: const Text('Order lab tests'),
                  ),
                ],
              ),
            ),
          if (error != null)
            Semantics(
                liveRegion: true,
                child: Text(error!,
                    style: const TextStyle(color: AppColors.danger))),
          FutureBuilder<Map<String, dynamic>>(
            future: documents,
            builder: (context, snapshot) {
              if (snapshot.connectionState != ConnectionState.done) {
                return const ListSkeleton(label: 'Loading care documents');
              }
              if (!snapshot.hasData) {
                final failure = snapshot.error;
                return PageStateCard(
                  icon: Icons.folder_off_outlined,
                  title: 'Care documents unavailable',
                  description:
                      failure is CareException ? failure.message : null,
                );
              }
              final records = snapshot.data!;
              final orders = records['orders'] as List;
              final prescriptions = records['prescriptions'] as List;
              return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (orders.isEmpty && prescriptions.isEmpty)
                      const Padding(
                        padding: EdgeInsets.only(top: AppSpace.small),
                        child: PageStateCard(
                          icon: Icons.folder_open_outlined,
                          title: 'No care documents yet',
                          description:
                              'Lab orders and issued prescriptions will appear here.',
                        ),
                      ),
                    for (final item in orders)
                      orderCard(item as Map<String, dynamic>),
                    for (final item in prescriptions)
                      prescriptionCard(item as Map<String, dynamic>),
                  ]);
            },
          ),
        ],
      );
}

class _CareDocumentCard extends StatelessWidget {
  const _CareDocumentCard({
    required this.icon,
    required this.title,
    required this.metadata,
    required this.children,
  });

  final IconData icon;
  final String title;
  final String metadata;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    return Card(
      margin: const EdgeInsets.only(top: AppSpace.gap),
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.medium),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              PageGlyph(icon: icon, size: 36),
              const SizedBox(width: AppSpace.gap),
              Expanded(
                  child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: type.titleMedium),
                  Text(metadata,
                      style: type.bodySmall?.copyWith(
                          color: AppColors.primaryDark,
                          fontWeight: FontWeight.w700)),
                ],
              )),
            ]),
            const SizedBox(height: AppSpace.small),
            for (final child in children)
              Padding(
                padding: const EdgeInsets.only(top: AppSpace.micro),
                child: child,
              ),
          ],
        ),
      ),
    );
  }
}

class _MedicationFields {
  final name = TextEditingController();
  final directions = TextEditingController();
  final nameFocus = FocusNode();

  void dispose() {
    nameFocus.dispose();
    name.dispose();
    directions.dispose();
  }
}

class CareFormScreen extends StatefulWidget {
  const CareFormScreen({
    super.key,
    required this.assignmentId,
    required this.prescription,
    this.careService,
  });
  final String assignmentId;
  final bool prescription;
  final CareService? careService;

  @override
  State<CareFormScreen> createState() => _CareFormScreenState();
}

class _CareFormScreenState extends State<CareFormScreen> {
  final form = GlobalKey<FormState>();
  late final service = widget.careService ?? CareService();
  final requestId = newClientRequestId();
  final notes = TextEditingController();
  final diagnosis = TextEditingController();
  final advice = TextEditingController();
  final followUp = TextEditingController();
  final medications = <_MedicationFields>[];
  final tests = <String>{};
  late Future<Map<String, dynamic>> catalog;
  String? facility;
  String? error;
  bool saving = false;

  @override
  void initState() {
    super.initState();
    if (!widget.prescription) catalog = service.labCatalog();
  }

  Future<void> submit() async {
    if (saving) return;
    final invalidFields = form.currentState!.validateGranularly();
    if (invalidFields.isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        final field = invalidFields.first;
        if (field.mounted) {
          Scrollable.ensureVisible(field.context,
              alignment: .12, duration: const Duration(milliseconds: 160));
        }
      });
      return;
    }
    if (!widget.prescription && (facility == null || tests.isEmpty)) {
      setState(() => error = 'Select a lab facility and at least one test.');
      return;
    }
    FocusScope.of(context).unfocus();
    setState(() {
      saving = true;
      error = null;
    });
    try {
      if (widget.prescription) {
        await service.issuePrescription(
          widget.assignmentId,
          requestId: requestId,
          diagnosis: diagnosis.text.trim(),
          medications: [
            for (final item in medications)
              {
                'name': item.name.text.trim(),
                'directions': item.directions.text.trim()
              },
          ],
          advice: advice.text.trim(),
          followUp: followUp.text.trim(),
        );
      } else {
        await service.orderLab(
          widget.assignmentId,
          requestId: requestId,
          facilityId: facility!,
          testCodes: tests.toList(),
          clinicalNotes: notes.text.trim(),
        );
      }
      if (mounted) Navigator.of(context).pop(true);
    } on CareException catch (failure) {
      if (mounted) setState(() => error = failure.message);
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  Widget field(
    TextEditingController controller,
    String label,
    int limit, {
    bool requiredField = false,
    bool singleLine = false,
    String? helperText,
    FocusNode? focusNode,
  }) =>
      TextFormField(
        key: ObjectKey(controller),
        controller: controller,
        focusNode: focusNode,
        decoration: InputDecoration(
          labelText: label,
          alignLabelWithHint: !singleLine,
          helperText: helperText,
          helperMaxLines: 3,
          counterText: '',
        ),
        maxLength: limit,
        minLines: singleLine ? 1 : 2,
        maxLines: singleLine ? 1 : 5,
        keyboardType: singleLine ? TextInputType.text : TextInputType.multiline,
        textInputAction:
            singleLine ? TextInputAction.next : TextInputAction.newline,
        textCapitalization: TextCapitalization.sentences,
        scrollPadding: const EdgeInsets.all(AppSpace.large),
        autovalidateMode: AutovalidateMode.onUserInteraction,
        enabled: !saving,
        validator: (value) =>
            requiredField && (value == null || value.trim().isEmpty)
                ? 'Required'
                : null,
      );

  void addMedication() {
    final item = _MedicationFields();
    setState(() => medications.add(item));
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && medications.contains(item)) item.nameFocus.requestFocus();
    });
  }

  void removeMedication(_MedicationFields item) {
    FocusScope.of(context).unfocus();
    setState(() => medications.remove(item));
    WidgetsBinding.instance.addPostFrameCallback((_) => item.dispose());
  }

  Widget labFields() => FutureBuilder<Map<String, dynamic>>(
        future: catalog,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done)
            return const LinearProgressIndicator();
          if (!snapshot.hasData)
            return Column(children: [
              const Text('Lab catalog is unavailable.'),
              TextButton(
                  onPressed: () =>
                      setState(() => catalog = service.labCatalog()),
                  child: const Text('Retry')),
            ]);
          final data = snapshot.data!;
          final facilities = data['facilities'] as List;
          final availableTests = data['tests'] as List;
          if (facilities.isEmpty || availableTests.isEmpty)
            return const Text('No active labs or tests are available.');
          return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                DropdownButtonFormField<String>(
                  initialValue: facility,
                  decoration: const InputDecoration(labelText: 'Lab facility'),
                  isExpanded: true,
                  items: [
                    for (final item in facilities)
                      DropdownMenuItem(
                          value: item['id'] as String,
                          child: Text(item['name'] as String)),
                  ],
                  onChanged: saving
                      ? null
                      : (value) => setState(() => facility = value),
                ),
                const SizedBox(height: AppSpace.medium),
                const SectionHeader(title: 'Requested tests'),
                const SizedBox(height: AppSpace.small),
                Card(
                    child: Column(children: [
                  for (final test in availableTests)
                    CheckboxListTile(
                      contentPadding:
                          const EdgeInsets.symmetric(horizontal: AppSpace.gap),
                      title: Text(test['name'] as String),
                      value: tests.contains(test['code']),
                      onChanged: saving
                          ? null
                          : (checked) => setState(() {
                                final code = test['code'] as String;
                                if (checked == true) {
                                  tests.add(code);
                                } else {
                                  tests.remove(code);
                                }
                              }),
                    ),
                ])),
                const SizedBox(height: AppSpace.medium),
                field(notes, 'Notes for the lab', 2000),
              ]);
        },
      );

  @override
  void dispose() {
    for (final controller in [notes, diagnosis, advice, followUp]) {
      controller.dispose();
    }
    for (final medication in medications) {
      medication.dispose();
    }
    if (widget.careService == null) service.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(
          title:
              Text(widget.prescription ? 'New prescription' : 'New lab order'),
        ),
        body: PaperSurface(
          child: SafeArea(
            child: Align(
              alignment: Alignment.topCenter,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 600),
                // The whole form remains mounted so every required field can
                // be validated even when it has been scrolled off screen.
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(
                    AppSpace.page,
                    AppSpace.medium,
                    AppSpace.page,
                    AppSpace.large,
                  ),
                  child: Form(
                    key: form,
                    child: FocusTraversalGroup(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          PageIntro(
                            icon: widget.prescription
                                ? Icons.description_outlined
                                : Icons.science_outlined,
                            title: widget.prescription
                                ? 'Prescription details'
                                : 'Laboratory request',
                            description: widget.prescription
                                ? 'Enter the diagnosis and instructions in English.'
                                : 'Choose a facility and the requested tests.',
                            compact: true,
                          ),
                          const SizedBox(height: AppSpace.large),
                          if (widget.prescription) ...[
                            field(diagnosis, 'Clinical diagnosis', 1000,
                                requiredField: true),
                            const SizedBox(height: AppSpace.section),
                            const SectionHeader(title: 'Medications'),
                            const SizedBox(height: AppSpace.small),
                            for (final (index, item) in medications.indexed)
                              Card(
                                key: ObjectKey(item),
                                margin:
                                    const EdgeInsets.only(bottom: AppSpace.gap),
                                child: Padding(
                                  padding: const EdgeInsets.all(AppSpace.gap),
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.stretch,
                                    children: [
                                      Row(
                                        children: [
                                          Expanded(
                                            child: Text(
                                                'Medication ${index + 1}',
                                                style: Theme.of(context)
                                                    .textTheme
                                                    .titleSmall),
                                          ),
                                          IconButton(
                                            onPressed: saving
                                                ? null
                                                : () => removeMedication(item),
                                            icon: const Icon(
                                                Icons.delete_outline),
                                            tooltip:
                                                'Remove medication ${index + 1}',
                                          ),
                                        ],
                                      ),
                                      field(item.name, 'Name and strength', 160,
                                          requiredField: true,
                                          singleLine: true,
                                          focusNode: item.nameFocus),
                                      const SizedBox(height: AppSpace.gap),
                                      field(item.directions, 'Directions', 500,
                                          requiredField: true,
                                          helperText:
                                              'Dose, route, frequency and duration'),
                                    ],
                                  ),
                                ),
                              ),
                            OutlinedButton.icon(
                              onPressed: saving || medications.length >= 20
                                  ? null
                                  : addMedication,
                              icon: const Icon(Icons.add),
                              label: const Text('Add medication'),
                            ),
                            const SizedBox(height: AppSpace.section),
                            const SectionHeader(title: 'Patient instructions'),
                            const SizedBox(height: AppSpace.small),
                            field(advice, 'Care advice', 2000),
                            const SizedBox(height: AppSpace.gap),
                            field(followUp, 'Follow-up', 1000),
                          ] else
                            labFields(),
                          const SizedBox(height: AppSpace.medium),
                          if (error case final message?)
                            Padding(
                              padding:
                                  const EdgeInsets.only(bottom: AppSpace.small),
                              child: Semantics(
                                liveRegion: true,
                                child: Text(message,
                                    style: TextStyle(
                                        color: Theme.of(context)
                                            .colorScheme
                                            .error)),
                              ),
                            ),
                          FilledButton(
                            onPressed: saving ||
                                    (!widget.prescription &&
                                        (facility == null || tests.isEmpty))
                                ? null
                                : submit,
                            child: Text(saving
                                ? 'Saving…'
                                : widget.prescription
                                    ? 'Issue prescription'
                                    : 'Send lab order'),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      );
}
