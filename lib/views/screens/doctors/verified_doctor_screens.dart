import 'package:flutter/material.dart';

import '../../../core/theme/app_artwork.dart';
import '../../../services/doctor_case_service.dart';
import '../../widgets/common/app_components.dart';
import '../../widgets/common/page_layout.dart';
import '../../../core/theme/app_tokens.dart';
import '../../widgets/common/illustrated_panel.dart';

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
  Widget build(BuildContext context) => PageList(
        children: [
          if (widget.selecting)
            const PageIntro(
              icon: Icons.verified_user_outlined,
              title: 'Choose a Doctor',
              description:
                  'Choose a verified Doctor to receive this case after you confirm sharing.',
            )
          else
            const IllustratedPanel(
              asset: AppArtwork.care,
              artSize: 104,
              child: AppHeader(
                title: 'Find a verified doctor',
                subtitle:
                    'Find a professional to review changes inside your mouth. Share your screening when you’re ready.',
              ),
            ),
          const SizedBox(height: AppSpace.section),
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
                return PageStateCard(
                  icon: Icons.cloud_off_outlined,
                  title: 'Verified Doctor profiles are unavailable.',
                  action: OutlinedButton(
                    onPressed: () => setState(() {
                      doctors = service.verifiedDoctors();
                    }),
                    child: const Text('Try again'),
                  ),
                );
              }
              if (!snapshot.hasData) {
                return const ListSkeleton(label: 'Loading doctor profiles');
              }
              final query = search.text.trim().toLowerCase();
              final visible = snapshot.data!
                  .where((doctor) =>
                      '${doctor['display_name']} ${doctor['specialization']} ${doctor['workplace']}'
                          .toLowerCase()
                          .contains(query))
                  .toList();
              if (visible.isEmpty) {
                return PageStateCard(
                  icon: Icons.person_search_outlined,
                  title: query.isEmpty
                      ? 'No verified Doctors are available.'
                      : 'No verified Doctor profiles match this search.',
                );
              }
              return Column(children: [
                for (final doctor in visible)
                  Card(
                      margin: const EdgeInsets.only(bottom: 10),
                      child: ListTile(
                        leading: const PageGlyph(icon: Icons.verified_outlined),
                        title:
                            Text(doctor['display_name'] as String? ?? 'Doctor'),
                        subtitle: Text([
                          doctor['specialization'],
                          doctor['workplace'],
                        ]
                            .whereType<String>()
                            .where((item) => item.trim().isNotEmpty)
                            .join(' · ')),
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
      );
}

class VerifiedDoctorDetail extends StatelessWidget {
  const VerifiedDoctorDetail({super.key, required this.doctor});
  final Map<String, dynamic> doctor;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Doctor profile')),
        body: PageList(children: [
          IllustratedPanel(
            asset: AppArtwork.care,
            artSize: 116,
            child: AppHeader(
              title: doctor['display_name'] as String? ?? 'Doctor',
              subtitle: 'Verified professional',
            ),
          ),
          const SizedBox(height: AppSpace.section),
          const SectionHeader(title: 'Professional details'),
          const SizedBox(height: AppSpace.small),
          Card(
            child: Column(children: [
              for (final entry in [
                ('Specialization', doctor['specialization']),
                ('Qualification', doctor['qualification']),
                ('Workplace / institution', doctor['workplace']),
              ])
                if (entry.$2 case final String detail when detail.isNotEmpty)
                  ListTile(title: Text(entry.$1), subtitle: Text(detail)),
            ]),
          ),
          const SizedBox(height: AppSpace.medium),
          const Card(
            child: ListTile(
              leading: Icon(Icons.lock_outline_rounded),
              title: Text('Share a screening'),
              subtitle: Text(
                  'Open a screening result or a saved screening in History and select this verified Doctor.'),
            ),
          ),
        ]),
      );
}
