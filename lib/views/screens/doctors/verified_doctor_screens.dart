import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../services/doctor_case_service.dart';
import '../../widgets/common/artwork_card.dart';
import '../../widgets/common/paper_surface.dart';

/// Public professional details come from verified Doctor records only.
class VerifiedDoctorDirectory extends StatefulWidget {
  const VerifiedDoctorDirectory(
      {super.key,
      this.embedded = false,
      this.selecting = false,
      this.caseService});

  final bool embedded;
  final bool selecting;
  final DoctorCaseService? caseService;

  @override
  State<VerifiedDoctorDirectory> createState() =>
      _VerifiedDoctorDirectoryState();
}

class _VerifiedDoctorDirectoryState extends State<VerifiedDoctorDirectory> {
  late final service = widget.caseService ?? DoctorCaseService();
  late Future<List<Map<String, dynamic>>> doctors = service.verifiedDoctors();
  final search = TextEditingController();

  @override
  void dispose() {
    if (widget.caseService == null) service.close();
    search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => PaperSurface(
          child: ListView(
        padding: const EdgeInsets.fromLTRB(22, 20, 22, 30),
        children: [
          if (widget.selecting) ...[
            Text('Choose a Doctor',
                style: Theme.of(context).textTheme.headlineMedium),
            const SizedBox(height: 8),
            const Text(
                'Choose a verified Doctor to receive this case after you confirm sharing.'),
          ] else
            ArtworkCard(
              asset: 'assets/images/find_care_card.webp',
              minimumHeight: 190,
              imageAlignment: Alignment.topCenter,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Find Care',
                      style: Theme.of(context)
                          .textTheme
                          .headlineSmall
                          ?.copyWith(color: Colors.white)),
                  const SizedBox(height: 6),
                  const Text(
                    'Browse verified doctors. To share a case, open a screening result or History.',
                    style:
                        TextStyle(color: AppColors.onArtworkMuted, height: 1.4),
                  ),
                ],
              ),
            ),
          const SizedBox(height: 18),
          TextField(
            controller: search,
            onChanged: (_) => setState(() {}),
            textInputAction: TextInputAction.search,
            decoration: InputDecoration(
              hintText: 'Name, specialty or workplace',
              labelText: 'Search doctors',
              prefixIcon: const Icon(Icons.search_rounded),
              suffixIcon: search.text.isEmpty
                  ? null
                  : IconButton(
                      tooltip: 'Clear search',
                      icon: const Icon(Icons.close_rounded),
                      onPressed: () => setState(search.clear),
                    ),
            ),
          ),
          const SizedBox(height: 18),
          FutureBuilder<List<Map<String, dynamic>>>(
            future: doctors,
            builder: (context, snapshot) {
              if (snapshot.hasError) {
                return Column(children: [
                  const Text('Verified Doctor profiles are unavailable.'),
                  TextButton(
                      onPressed: () => setState(() {
                            doctors = service.verifiedDoctors();
                          }),
                      child: const Text('Try again')),
                ]);
              }
              if (!snapshot.hasData) {
                return const Center(child: CircularProgressIndicator());
              }
              final query = search.text.trim().toLowerCase();
              final visible = snapshot.data!
                  .where((doctor) =>
                      '${doctor['display_name']} ${doctor['specialization']} ${doctor['workplace']}'
                          .toLowerCase()
                          .contains(query))
                  .toList();
              if (visible.isEmpty) {
                return Text(query.isEmpty
                    ? 'No verified Doctors are available.'
                    : 'No verified Doctor profiles match this search.');
              }
              return Column(children: [
                for (final doctor in visible)
                  Card(
                      margin: const EdgeInsets.only(bottom: 10),
                      child: ListTile(
                        leading: const CircleAvatar(
                          backgroundColor: AppColors.mint,
                          foregroundColor: AppColors.teal,
                          child: Icon(Icons.verified_rounded),
                        ),
                        title:
                            Text(doctor['display_name'] as String? ?? 'Doctor'),
                        subtitle: Text(
                            '${doctor['specialization'] ?? ''}\n${doctor['workplace'] ?? ''}'),
                        isThreeLine: true,
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () {
                          if (widget.selecting) {
                            if (doctor['directory_id'] is String) {
                              Navigator.pop(context, doctor);
                            } else {
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                    content: Text(
                                        'Doctor selection is unavailable until the server is updated.')),
                              );
                            }
                          } else {
                            Navigator.push(
                                context,
                                MaterialPageRoute<void>(
                                  builder: (_) =>
                                      VerifiedDoctorDetail(doctor: doctor),
                                ));
                          }
                        },
                      )),
              ]);
            },
          ),
        ],
      ));
}

class VerifiedDoctorDetail extends StatelessWidget {
  const VerifiedDoctorDetail({super.key, required this.doctor});
  final Map<String, dynamic> doctor;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Doctor profile')),
        body: ListView(padding: const EdgeInsets.all(22), children: [
          const Center(
              child: Icon(Icons.verified_rounded,
                  size: 52, color: AppColors.teal)),
          const SizedBox(height: 14),
          Text(doctor['display_name'] as String? ?? 'Doctor',
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.headlineMedium),
          const SizedBox(height: 8),
          const Text('Verified professional', textAlign: TextAlign.center),
          const SizedBox(height: 25),
          for (final entry in [
            ('Specialization', doctor['specialization']),
            ('Qualification', doctor['qualification']),
            ('Workplace / institution', doctor['workplace']),
          ])
            if (entry.$2 is String && (entry.$2 as String).isNotEmpty)
              ListTile(
                  title: Text(entry.$1), subtitle: Text(entry.$2 as String)),
          const SizedBox(height: 18),
          const Text(
              'To share a case, open a screening result or a saved screening in History and select this verified Doctor.'),
        ]),
      );
}
