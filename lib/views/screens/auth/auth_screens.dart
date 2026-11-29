import 'package:clerk_flutter/clerk_flutter.dart';
import 'package:clerk_flutter/src/widgets/authentication/clerk_forgotten_password_panel.dart';
import 'package:clerk_flutter/src/widgets/authentication/clerk_sign_in_panel.dart';
import 'package:clerk_flutter/src/widgets/authentication/clerk_sign_up_panel.dart';
import 'package:flutter/material.dart';

import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_tokens.dart';
import '../../widgets/common/app_components.dart';
import '../../widgets/common/page_layout.dart';

class LoginScreen extends StatelessWidget {
  const LoginScreen(
      {super.key, this.sessionExpired = false, this.role = 'patient'});

  final bool sessionExpired;
  final String role;

  @override
  Widget build(BuildContext context) => _AuthScaffold(
        title: role == 'admin'
            ? 'Admin sign in'
            : role == 'doctor'
                ? 'Doctor sign in'
                : 'Patient sign in',
        subtitle: sessionExpired
            ? 'Your session has ended. Sign in to continue.'
            : role == 'doctor'
                ? 'Use your Oralyn account to access your professional workspace.'
                : role == 'admin'
                    ? 'Authorized administrators only.'
                    : 'Sign in to continue your oral health journey.',
        child: const ClerkErrorListener(child: ClerkSignInPanel()),
        footer: role == 'admin'
            ? const SizedBox.shrink()
            : TextButton(
                onPressed: () => Navigator.pushNamed(
                    context,
                    role == 'doctor'
                        ? AppRoutes.doctorRegister
                        : AppRoutes.register),
                child: Text(
                    role == 'doctor'
                        ? 'New Doctor? Apply for verification'
                        : 'New to Oralyn? Create account',
                    style: const TextStyle(color: AppColors.accent)),
              ),
      );
}

class RegisterScreen extends StatelessWidget {
  const RegisterScreen({super.key, this.role = 'patient'});

  final String role;

  @override
  Widget build(BuildContext context) => _AuthScaffold(
        title: role == 'doctor'
            ? 'Create a Doctor account'
            : 'Create your account',
        subtitle: role == 'doctor'
            ? 'After email verification, submit your professional details for review.'
            : 'Keep your screening guidance and care options in one place.',
        child: const ClerkErrorListener(child: ClerkSignUpPanel()),
        footer: TextButton(
          onPressed: () => Navigator.pushReplacementNamed(context,
              role == 'doctor' ? AppRoutes.doctorLogin : AppRoutes.login),
          child: const Text('Already have an account? Sign in',
              style: TextStyle(color: AppColors.accent)),
        ),
      );
}

class AuthChoiceScreen extends StatelessWidget {
  const AuthChoiceScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: ModalRoute.of(context)?.canPop == true ? AppBar() : null,
        body: PageList(
          maxWidth: 500,
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(AppSpace.medium),
                child: Column(
                  children: [
                    const OralynLogo(size: 56),
                    const SizedBox(height: AppSpace.gap),
                    Text('Welcome to Oralyn',
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.displaySmall),
                    const SizedBox(height: AppSpace.small),
                    Text(
                        'Personal screening and professional review, in one secure place.',
                        textAlign: TextAlign.center,
                        style: Theme.of(context)
                            .textTheme
                            .bodyMedium
                            ?.copyWith(color: AppColors.secondaryText)),
                  ],
                ),
              ),
            ),
            const SizedBox(height: AppSpace.section),
            const SectionHeader(title: 'Choose an account type'),
            const SizedBox(height: AppSpace.gap),
            _RoleEntry(
              icon: Icons.person_outline_rounded,
              title: 'Continue as Patient',
              description: 'Screen, save results, and request care.',
              onTap: () => Navigator.pushNamed(context, AppRoutes.login),
              secondaryLabel: 'Register as Patient',
              onSecondary: () =>
                  Navigator.pushNamed(context, AppRoutes.register),
            ),
            const SizedBox(height: AppSpace.gap),
            _RoleEntry(
              icon: Icons.medical_services_outlined,
              title: 'Continue as Doctor',
              description: 'Review cases assigned to your verified account.',
              onTap: () => Navigator.pushNamed(context, AppRoutes.doctorLogin),
              secondaryLabel: 'Apply as Doctor',
              onSecondary: () =>
                  Navigator.pushNamed(context, AppRoutes.doctorRegister),
            ),
            const SizedBox(height: AppSpace.medium),
            const Divider(),
            Center(
              child: TextButton.icon(
                onPressed: () =>
                    Navigator.pushNamed(context, AppRoutes.adminLogin),
                icon: const Icon(Icons.admin_panel_settings_outlined),
                label: const Text('Admin sign in'),
              ),
            ),
          ],
        ),
      );
}

class _RoleEntry extends StatelessWidget {
  const _RoleEntry(
      {required this.icon,
      required this.title,
      required this.description,
      required this.onTap,
      required this.secondaryLabel,
      required this.onSecondary});
  final IconData icon;
  final String title;
  final String description;
  final VoidCallback onTap;
  final String secondaryLabel;
  final VoidCallback onSecondary;

  @override
  Widget build(BuildContext context) => Card(
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ListTile(
              contentPadding: const EdgeInsets.all(AppSpace.gap),
              leading: PageGlyph(icon: icon),
              title: Text(title, style: Theme.of(context).textTheme.labelLarge),
              subtitle: Text(description,
                  style: Theme.of(context).textTheme.bodySmall),
              trailing: const Icon(Icons.chevron_right_rounded, size: 20),
              onTap: onTap,
            ),
            const Divider(height: 1, indent: 68, endIndent: AppSpace.gap),
            Padding(
              padding: const EdgeInsetsDirectional.only(start: 56),
              child: TextButton(
                  onPressed: onSecondary, child: Text(secondaryLabel)),
            ),
          ],
        ),
      );
}

class ForgotPasswordScreen extends StatelessWidget {
  const ForgotPasswordScreen({super.key});

  @override
  Widget build(BuildContext context) => _AuthScaffold(
        title: 'Reset password',
        subtitle: 'Enter your email to receive a recovery code.',
        child: FilledButton(
          onPressed: () => ClerkForgottenPasswordPanel.show(context),
          child: const Text('Continue'),
        ),
        footer: TextButton(
          onPressed: () =>
              Navigator.pushReplacementNamed(context, AppRoutes.login),
          child: const Text('Back to sign in',
              style: TextStyle(color: AppColors.accent)),
        ),
      );
}

class ExpiredSessionScreen extends StatelessWidget {
  const ExpiredSessionScreen({super.key});

  @override
  Widget build(BuildContext context) => _AuthScaffold(
        title: 'Session ended',
        subtitle: 'Sign in again to continue your screening.',
        child: FilledButton(
          onPressed: () async {
            try {
              await ClerkAuth.of(context, listen: false).signOut();
              if (context.mounted) {
                Navigator.pushNamedAndRemoveUntil(
                    context, AppRoutes.authChoice, (_) => false);
              }
            } catch (_) {
              if (context.mounted) {
                ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
                  content: Text('Could not reset the session. Please retry.'),
                ));
              }
            }
          },
          child: const Text('Sign in again'),
        ),
        footer: const SizedBox.shrink(),
      );
}

class _AuthScaffold extends StatelessWidget {
  const _AuthScaffold({
    required this.title,
    required this.subtitle,
    required this.child,
    required this.footer,
  });

  final String title;
  final String subtitle;
  final Widget child;
  final Widget footer;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Oralyn')),
        body: PageList(maxWidth: 500, children: [
          PageIntro(
              icon: Icons.lock_outline_rounded,
              title: title,
              description: subtitle),
          const SizedBox(height: AppSpace.section),
          Card(
              child: Padding(
                  padding: const EdgeInsets.all(AppSpace.medium),
                  child: child)),
          const SizedBox(height: AppSpace.medium),
          Center(child: footer),
          Center(
            child: TextButton(
              onPressed: () => Navigator.pushNamedAndRemoveUntil(
                  context, AppRoutes.authChoice, (_) => false),
              child: const Text('Choose another account type'),
            ),
          ),
        ]),
      );
}
