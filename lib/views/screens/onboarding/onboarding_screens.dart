import 'package:flutter/material.dart';
import 'package:clerk_flutter/clerk_flutter.dart';

import '../../../core/constants/app_constants.dart';
import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_artwork.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
import '../../widgets/common/app_components.dart';
import '../../widgets/common/artwork_stage.dart';
import '../../widgets/common/paper_surface.dart';

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 700),
  )..forward();

  @override
  void initState() {
    super.initState();
    Future<void>.delayed(const Duration(milliseconds: 1500), () {
      if (mounted)
        Navigator.pushReplacementNamed(
          context,
          ClerkAuth.of(context, listen: false).isSignedIn
              ? AppRoutes.home
              : AppRoutes.onboarding,
        );
    });
  }

  @override
  void dispose() {
    controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.ink,
      body: Center(
        child: FadeTransition(
          opacity: CurvedAnimation(parent: controller, curve: Curves.easeOut),
          child: const Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              OralynLogo(size: 70, onDark: true),
              SizedBox(height: 22),
              Text(
                AppConstants.appName,
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 31,
                  fontWeight: FontWeight.w600,
                  letterSpacing: -.5,
                ),
              ),
              SizedBox(height: 7),
              Text(
                AppConstants.subtitle,
                style: TextStyle(
                  color: AppColors.accentOnDark,
                  fontSize: 14,
                  letterSpacing: .2,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final pageController = PageController();
  int page = 0;
  static const pages = [
    (
      title: 'Understand oral changes earlier',
      body:
          'Use your smartphone to document a concern and receive clear preliminary guidance.',
      asset: AppArtwork.screening,
    ),
    (
      title: 'AI-assisted visual screening',
      body:
          'Oralyn reviews visible image patterns and explains what influenced the screening.',
      asset: AppArtwork.camera,
    ),
    (
      title: 'Know your next step',
      body:
          'Get practical referral guidance and discover nearby oral health professionals.',
      asset: AppArtwork.care,
    ),
  ];

  void next() {
    if (page == pages.length - 1) {
      Navigator.pushReplacementNamed(context, AppRoutes.authChoice);
    } else if (!AppMotion.enabledOf(context)) {
      pageController.jumpToPage(page + 1);
    } else {
      pageController.nextPage(
        duration: const Duration(milliseconds: 260),
        curve: Curves.easeOutCubic,
      );
    }
  }

  @override
  void dispose() {
    pageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: PaperSurface(
          child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(22, 12, 22, 22),
          child: Column(
            children: [
              Row(
                children: [
                  const OralynLogo(size: 40),
                  const Spacer(),
                  TextButton(
                    onPressed: () => Navigator.pushReplacementNamed(
                      context,
                      AppRoutes.authChoice,
                    ),
                    child: const Text(
                      'Skip',
                      style: TextStyle(color: AppColors.secondaryText),
                    ),
                  ),
                ],
              ),
              Expanded(
                child: PageView.builder(
                  controller: pageController,
                  onPageChanged: (value) => setState(() => page = value),
                  itemCount: pages.length,
                  itemBuilder: (context, index) {
                    final item = pages[index];
                    return LayoutBuilder(
                      builder: (context, constraints) {
                        final compact = constraints.maxHeight < 460;
                        return SingleChildScrollView(
                          child: ConstrainedBox(
                            constraints: BoxConstraints(
                                minHeight: constraints.maxHeight),
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                ArtworkStage(
                                  asset: item.asset,
                                  size: compact ? 170 : 230,
                                  reveal: true,
                                ),
                                SizedBox(height: compact ? 22 : 34),
                                Text(
                                  item.title,
                                  style: Theme.of(context)
                                      .textTheme
                                      .displaySmall
                                      ?.copyWith(fontSize: compact ? 26 : 31),
                                  textAlign: TextAlign.center,
                                ),
                                const SizedBox(height: 12),
                                Text(
                                  item.body,
                                  style: Theme.of(context)
                                      .textTheme
                                      .bodyLarge
                                      ?.copyWith(
                                          color: AppColors.secondaryText),
                                  textAlign: TextAlign.center,
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    );
                  },
                ),
              ),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(
                  pages.length,
                  (index) => AnimatedContainer(
                    duration:
                        AppMotion.durationOf(context, AppMotion.transition),
                    width: page == index ? 24 : 7,
                    height: 7,
                    margin: const EdgeInsets.symmetric(horizontal: 3),
                    decoration: BoxDecoration(
                      color:
                          page == index ? AppColors.accent : AppColors.divider,
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 22),
              PrimaryButton(
                label: page == pages.length - 1 ? 'Get Started' : 'Continue',
                onPressed: next,
              ),
            ],
          ),
        ),
      )),
    );
  }
}
