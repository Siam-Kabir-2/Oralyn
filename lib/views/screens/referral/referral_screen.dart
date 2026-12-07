import 'package:flutter/material.dart';

import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_tokens.dart';
import '../../../data/mock/mock_data.dart';
import '../../../models/screening_result.dart';
import '../../widgets/common/app_components.dart';
import '../../widgets/common/page_layout.dart';

class ReferralScreen extends StatelessWidget {
  const ReferralScreen({super.key, required this.result});
  final ScreeningResult result;

  @override
  Widget build(BuildContext context) {
    final careType = result.risk == RiskLevel.promptSpecialistReview
        ? 'Oral & Maxillofacial Surgery'
        : 'Oral Medicine';
    final nearby = MockData.doctors
        .where(
          (doctor) =>
              doctor.specialty.contains(careType.split(' ').first) ||
              doctor.specialty.contains('Oral'),
        )
        .take(3)
        .toList();
    return Scaffold(
      appBar: AppBar(title: const Text('Referral guidance')),
      body: PageList(
        children: [
          Card(
            color: AppColors.tintedSurface,
            child: Padding(
              padding: const EdgeInsets.all(AppSpace.medium),
              child: PageIntro(
                compact: true,
                icon: Icons.medical_services_outlined,
                title: careType,
                description: result.risk == RiskLevel.promptSpecialistReview
                    ? 'Arrange a prompt specialist examination.'
                    : 'Arrange an examination with an oral medicine specialist.',
              ),
            ),
          ),
          const SizedBox(height: AppSpace.medium),
          PrimaryButton(
            label: 'Find verified Doctors',
            icon: Icons.search_rounded,
            onPressed: () =>
                Navigator.pushNamed(context, AppRoutes.doctorSearch),
          ),
          const SizedBox(height: AppSpace.section),
          SectionHeader(
            title: 'Demo care locations',
            action: 'View map',
            onTap: () => Navigator.pushNamed(context, AppRoutes.map),
          ),
          const SizedBox(height: AppSpace.small),
          ...nearby.map(
            (doctor) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: DoctorCard(
                doctor: doctor,
                onTap: () => Navigator.pushNamed(
                  context,
                  AppRoutes.doctorDetail,
                  arguments: doctor,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
