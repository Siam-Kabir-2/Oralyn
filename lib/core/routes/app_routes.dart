import 'package:flutter/material.dart';
import 'package:clerk_flutter/clerk_flutter.dart';

import '../../data/mock/mock_data.dart';
import '../../models/doctor.dart';
import '../../models/screening_result.dart';
import '../../models/screening_session.dart';
import '../../views/screens/auth/auth_screens.dart';
import '../../views/screens/doctors/doctor_screens.dart';
import '../../views/screens/doctors/doctor_workspace.dart';
import '../../views/screens/doctors/doctor_account_screens.dart';
import '../../views/screens/education/education_screen.dart';
import '../../views/screens/history/history_screens.dart';
import '../../views/screens/onboarding/onboarding_screens.dart';
import '../../views/screens/profile/profile_screens.dart';
import '../../views/screens/referral/referral_screen.dart';
import '../../views/screens/result/result_screens.dart';
import '../../views/screens/screening/screening_flow.dart';
import '../../views/screens/settings/api_settings_screen.dart';
import '../theme/app_motion.dart';

abstract final class AppRoutes {
  static const splash = '/';
  static const onboarding = '/onboarding';
  static const login = '/login';
  static const register = '/register';
  static const authChoice = '/choose-role';
  static const doctorLogin = '/doctor/login';
  static const doctorRegister = '/doctor/register';
  static const doctorApply = '/doctor/apply';
  static const doctorProfile = '/doctor/profile';
  static const doctorMessages = '/doctor/messages';
  static const forgotPassword = '/forgot-password';
  static const home = '/home';
  static const preparation = '/screening/preparation';
  static const capture = '/screening/capture';
  static const preview = '/screening/preview';
  static const quality = '/screening/quality';
  static const analysis = '/screening/analysis';
  static const result = '/screening/result';
  static const explainability = '/screening/explainability';
  static const referral = '/referral';
  static const doctorSearch = '/doctors/search';
  static const doctorDetail = '/doctors/detail';
  static const map = '/doctors/map';
  static const history = '/history';
  static const historyDetail = '/history/detail';
  static const education = '/education';
  static const privacy = '/privacy';
  static const about = '/about';
  static const apiSettings = '/settings/screening-server';

  static Route<dynamic> onGenerateRoute(RouteSettings settings) {
    final page = switch (settings.name) {
      splash => const SplashScreen(),
      onboarding => const OnboardingScreen(),
      authChoice ||
      login ||
      register ||
      doctorLogin ||
      doctorRegister ||
      forgotPassword =>
        null,
      doctorApply => const RoleHomeScreen(
          preferredRole: 'doctor', openDoctorApplication: true),
      doctorProfile => const DoctorProfileScreen(),
      doctorMessages => const DoctorMessagesScreen(),
      home => RoleHomeScreen(
          preferredRole: settings.arguments is String
              ? settings.arguments! as String
              : null),
      preparation => const ScreeningPreparationScreen(),
      capture => CaptureScreen(saveToHistory: settings.arguments == true),
      preview => ImagePreviewScreen(
          photo: settings.arguments is ScreeningPhoto
              ? settings.arguments! as ScreeningPhoto
              : null,
        ),
      quality => QualityCheckScreen(
          photo: settings.arguments is ScreeningPhoto
              ? settings.arguments! as ScreeningPhoto
              : null,
        ),
      analysis => AnalysisScreen(
          photo: settings.arguments is ScreeningPhoto
              ? settings.arguments! as ScreeningPhoto
              : null,
        ),
      result => ResultScreen(
          outcome: settings.arguments is ScreeningOutcome
              ? settings.arguments! as ScreeningOutcome
              : ScreeningOutcome(
                  result: settings.arguments is ScreeningResult
                      ? settings.arguments! as ScreeningResult
                      : MockData.results[MockData.activeScenarioIndex],
                ),
        ),
      explainability => ExplainabilityScreen(
          result: settings.arguments is ScreeningResult
              ? settings.arguments! as ScreeningResult
              : MockData.results[MockData.activeScenarioIndex],
        ),
      referral => ReferralScreen(
          result: settings.arguments is ScreeningResult
              ? settings.arguments! as ScreeningResult
              : MockData.results[MockData.activeScenarioIndex],
        ),
      doctorSearch => const DoctorSearchScreen(),
      doctorDetail => DoctorDetailScreen(
          doctor: settings.arguments is Doctor
              ? settings.arguments! as Doctor
              : MockData.doctors.first,
        ),
      map => const MapScreen(),
      history => const HistoryScreen(standalone: true),
      historyDetail => settings.arguments is ScreeningResult
          ? HistoryDetailScreen(
              result: settings.arguments! as ScreeningResult,
            )
          : const HistoryScreen(standalone: true),
      education => const EducationScreen(),
      privacy => const PrivacyScreen(),
      about => const AboutScreen(),
      apiSettings => const ApiSettingsScreen(),
      _ => const _NotFoundScreen(),
    };
    final authEntry = page == null;
    return PageRouteBuilder<dynamic>(
      settings: settings,
      transitionDuration: AppMotion.transition,
      reverseTransitionDuration: AppMotion.exit,
      pageBuilder: (_, animation, __) {
        if (settings.name == splash || settings.name == onboarding) {
          return page!;
        }
        return AuthChoiceScreen(
          initialRoute: authEntry ? settings.name! : authChoice,
          sessionGate: (selection, signedOutView) => _AuthRoute(
            routeName: authEntry || selection != authChoice
                ? selection
                : settings.name,
            child: page,
            signedOutView: signedOutView,
            localDoctorRegistration:
                selection == doctorRegister && settings.name != doctorRegister,
          ),
        );
      },
      transitionsBuilder: (context, animation, _, child) {
        if (!AppMotion.enabledOf(context)) return child;
        final progress = animation.drive(CurveTween(curve: AppMotion.curve));
        final offset = Tween(
          begin: const Offset(0, .022),
          end: Offset.zero,
        );
        return FadeTransition(
          opacity: progress,
          child: SlideTransition(
            position: progress.drive(offset),
            child: child,
          ),
        );
      },
    );
  }
}

class _AuthRoute extends StatelessWidget {
  const _AuthRoute({
    required this.routeName,
    required this.child,
    required this.signedOutView,
    required this.localDoctorRegistration,
  });

  final String? routeName;
  final Widget? child;
  final Widget signedOutView;
  final bool localDoctorRegistration;

  @override
  Widget build(BuildContext context) {
    final isAuthRoute = routeName == AppRoutes.authChoice ||
        routeName == AppRoutes.doctorLogin ||
        routeName == AppRoutes.doctorRegister ||
        routeName == AppRoutes.login ||
        routeName == AppRoutes.register ||
        routeName == AppRoutes.forgotPassword;
    return ClerkAuthBuilder(
      signedInBuilder: (_, auth) {
        final session = auth.session;
        final active = session != null &&
            session.isActive &&
            session.expireAt.isAfter(DateTime.now());
        if (!active) {
          return const ExpiredSessionScreen();
        }
        if (routeName == AppRoutes.doctorRegister) {
          void leaveApplication() => Navigator.of(context, rootNavigator: true)
              .pushNamedAndRemoveUntil(AppRoutes.home, (_) => false);
          final application = RoleHomeScreen(
            key: ValueKey(auth.user?.id),
            preferredRole: 'doctor',
            openDoctorApplication: true,
            onDoctorApplicationBack:
                localDoctorRegistration ? leaveApplication : null,
          );
          if (!localDoctorRegistration) return application;
          return PopScope<Object?>(
            canPop: false,
            onPopInvokedWithResult: (didPop, _) {
              if (!didPop) leaveApplication();
            },
            child: application,
          );
        }
        if (isAuthRoute) {
          return _SignedInHomeRedirect(
            preferredRole: switch (routeName) {
              AppRoutes.doctorLogin => 'doctor',
              AppRoutes.login || AppRoutes.register => 'patient',
              _ => null,
            },
          );
        }
        if (routeName == AppRoutes.home || routeName == AppRoutes.doctorApply) {
          return KeyedSubtree(key: ValueKey(auth.user?.id), child: child!);
        }
        return child!;
      },
      signedOutBuilder: (_, __) => signedOutView,
    );
  }
}

class _SignedInHomeRedirect extends StatefulWidget {
  const _SignedInHomeRedirect({this.preferredRole});
  final String? preferredRole;

  @override
  State<_SignedInHomeRedirect> createState() => _SignedInHomeRedirectState();
}

class _SignedInHomeRedirectState extends State<_SignedInHomeRedirect> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        Navigator.of(context, rootNavigator: true).pushNamedAndRemoveUntil(
          AppRoutes.home,
          (_) => false,
          arguments: widget.preferredRole,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) => const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      );
}

class _NotFoundScreen extends StatelessWidget {
  const _NotFoundScreen();

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(),
        body: const Center(child: Text('This page is not available.')),
      );
}
