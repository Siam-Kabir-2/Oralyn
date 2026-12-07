import 'package:flutter/material.dart';
import 'package:clerk_flutter/clerk_flutter.dart';

import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_artwork.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
import '../../widgets/common/app_components.dart';
import '../../widgets/common/artwork_stage.dart';
import '../../widgets/common/paper_surface.dart';
import '../../../core/theme/app_tokens.dart';

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      Navigator.pushReplacementNamed(
        context,
        ClerkAuth.of(context, listen: false).isSignedIn
            ? AppRoutes.home
            : AppRoutes.onboarding,
      );
    });
  }

  @override
  Widget build(BuildContext context) => const Scaffold(
        body: BrandLaunch(),
      );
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
      artSize: 204.0,
    ),
    (
      title: 'AI-assisted visual screening',
      body:
          'Oralyn reviews visible patterns and provides preliminary guidance. It does not diagnose conditions.',
      asset: AppArtwork.camera,
      artSize: 200.0,
    ),
    (
      title: 'Know your next step',
      body:
          'Get practical referral guidance and discover nearby oral health professionals.',
      asset: AppArtwork.care,
      artSize: 196.0,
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
                  const SizedBox(width: AppSpace.gap),
                  Expanded(
                      child: Text('Oralyn',
                          style: Theme.of(context).textTheme.titleLarge)),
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
                                DecoratedBox(
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(
                                        AppRadius.feature),
                                    border: Border.all(
                                        color: AppColors.surfaceOutline),
                                    gradient: const LinearGradient(
                                      begin: Alignment.topLeft,
                                      end: Alignment.bottomRight,
                                      colors: [
                                        AppColors.surface,
                                        AppColors.accentTint
                                      ],
                                    ),
                                  ),
                                  child: SizedBox(
                                    width: double.infinity,
                                    height: compact ? 175 : 234,
                                    child: Center(
                                      child: ArtworkStage(
                                          asset: item.asset,
                                          size: compact
                                              ? item.artSize * .75
                                              : item.artSize,
                                          reveal: true),
                                    ),
                                  ),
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
