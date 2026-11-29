import 'package:clerk_flutter/clerk_flutter.dart';
import 'package:clerk_flutter/src/widgets/authentication/clerk_forgotten_password_panel.dart';
import 'package:clerk_flutter/src/widgets/authentication/clerk_sign_up_panel.dart';
import 'package:flutter/material.dart';

import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_tokens.dart';
import '../../widgets/common/app_components.dart';
import '../../widgets/common/page_layout.dart';
import 'password_sign_in_form.dart';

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
        message: sessionExpired
            ? 'Your session has ended. Sign in to continue.'
            : null,
        frameChild: false,
        child: const PasswordSignInForm(),
        footer: role == 'admin'
            ? null
            : TextButton(
                onPressed: () => Navigator.pushNamed(
                    context,
                    role == 'doctor'
                        ? AppRoutes.doctorRegister
                        : AppRoutes.register),
                child: Text(role == 'doctor'
                    ? 'Apply as Doctor'
                    : 'Create a patient account'),
              ),
      );
}

class RegisterScreen extends StatelessWidget {
  const RegisterScreen({super.key, this.role = 'patient'});

  final String role;

  @override
  Widget build(BuildContext context) {
    final doctor = role == 'doctor';
    return _AuthScaffold(
      title: doctor ? 'Create a Doctor account' : 'Create an account',
      message: doctor
          ? 'After verifying your email, submit your professional details.'
          : null,
      child: const ClerkErrorListener(child: ClerkSignUpPanel()),
      footer: TextButton(
        onPressed: () => Navigator.pushReplacementNamed(
            context, doctor ? AppRoutes.doctorLogin : AppRoutes.login),
        child: const Text('Already have an account? Sign in'),
      ),
    );
  }
}

class AuthChoiceScreen extends StatelessWidget {
  const AuthChoiceScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: ModalRoute.of(context)?.canPop == true ? _authAppBar() : null,
        body: _AuthPage(
          children: [
            const _AuthHeading(title: 'Sign in to Oralyn'),
            const SizedBox(height: AppSpace.section),
            const _RaisedAuthSurface(
              child: Column(
                children: [
                  _AccountRow(
                    icon: Icons.person_outline_rounded,
                    title: 'Continue as Patient',
                    subtitle: 'Screenings, results and care',
                    route: AppRoutes.login,
                  ),
                  Divider(height: 1, indent: 64),
                  _AccountRow(
                    icon: Icons.medical_services_outlined,
                    title: 'Continue as Doctor',
                    subtitle: 'Assigned cases and reviews',
                    route: AppRoutes.doctorLogin,
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpace.section),
            const SectionHeader(title: 'New to Oralyn?'),
            const SizedBox(height: AppSpace.small),
            const _RaisedAuthSurface(
              child: Column(
                children: [
                  _AccountRow(
                    icon: Icons.person_add_outlined,
                    title: 'Create a patient account',
                    route: AppRoutes.register,
                  ),
                  Divider(height: 1, indent: 64),
                  _AccountRow(
                    icon: Icons.assignment_outlined,
                    title: 'Apply as Doctor',
                    route: AppRoutes.doctorRegister,
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpace.medium),
            Align(
              alignment: Alignment.center,
              child: TextButton.icon(
                onPressed: () =>
                    Navigator.pushNamed(context, AppRoutes.adminLogin),
                icon: const Icon(Icons.admin_panel_settings_outlined, size: 18),
                label: const Text('Admin sign in'),
              ),
            ),
          ],
        ),
      );
}

class _AccountRow extends StatelessWidget {
  const _AccountRow({
    required this.icon,
    required this.title,
    required this.route,
    this.subtitle,
  });

  final IconData icon;
  final String title;
  final String route;
  final String? subtitle;

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(
          horizontal: AppSpace.gap, vertical: AppSpace.small),
      leading: PageGlyph(icon: icon, size: 40),
      title: Text(title, style: type.labelLarge),
      subtitle:
          subtitle == null ? null : Text(subtitle!, style: type.bodySmall),
      trailing: const Icon(Icons.chevron_right_rounded, size: 20),
      onTap: () => Navigator.pushNamed(context, route),
    );
  }
}

class ForgotPasswordScreen extends StatelessWidget {
  const ForgotPasswordScreen({super.key});

  @override
  Widget build(BuildContext context) => _AuthScaffold(
        title: 'Reset password',
        message: 'Enter your email to receive a recovery code.',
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
        message: 'Sign in again to continue your screening.',
        showBackButton: false,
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
      );
}

const _authTop = Color(0xFFE7EFFC);

AppBar _authAppBar({Widget? leading}) => AppBar(
      leading: leading,
      backgroundColor: _authTop,
      shape: const Border(),
    );

class _AuthPage extends StatelessWidget {
  const _AuthPage({required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Stack(
        fit: StackFit.expand,
        children: [
          const _AuthBackdrop(),
          SafeArea(
            child: Align(
              alignment: Alignment.topCenter,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 460),
                child: ListView(
                  keyboardDismissBehavior:
                      ScrollViewKeyboardDismissBehavior.onDrag,
                  padding: const EdgeInsets.fromLTRB(AppSpace.page,
                      AppSpace.section, AppSpace.page, AppSpace.large),
                  children: children,
                ),
              ),
            ),
          ),
        ],
      );
}

class _AuthBackdrop extends StatelessWidget {
  const _AuthBackdrop();

  @override
  Widget build(BuildContext context) => const ExcludeSemantics(
        child: IgnorePointer(
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [_authTop, Color(0xFFDCE8FD), Color(0xFFF2F6FF)],
                stops: [0, .55, 1],
              ),
            ),
            child: Stack(
              children: [
                Positioned(
                  left: -110,
                  top: -98,
                  child: _AuthOrb(size: 270),
                ),
                Positioned(
                  right: -67,
                  top: 132,
                  child: _AuthOrb(size: 136),
                ),
                Positioned(
                  right: -136,
                  bottom: -153,
                  child: _AuthOrb(size: 310),
                ),
              ],
            ),
          ),
        ),
      );
}

class _AuthOrb extends StatelessWidget {
  const _AuthOrb({required this.size});

  final double size;

  @override
  Widget build(BuildContext context) => SizedBox.square(
        dimension: size,
        child: DecoratedBox(
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: const LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [Color(0x99FFFFFF), Color(0x78A6C0F3)],
            ),
            border: Border.all(color: const Color(0xC9FFFFFF), width: 1.4),
            boxShadow: const [
              BoxShadow(
                color: Color(0x2A4878CF),
                blurRadius: 29,
                offset: Offset(9, 12),
              ),
            ],
          ),
        ),
      );
}

class _RaisedAuthSurface extends StatelessWidget {
  const _RaisedAuthSurface({required this.child, this.radius = 24});

  final Widget child;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final corners = BorderRadius.circular(radius);
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: corners,
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFFCFDFF), Color(0xFFEDF3FF)],
        ),
        border: Border.all(color: const Color(0xFFE7EFFF)),
        boxShadow: const [
          BoxShadow(
            color: Color(0xBDFFFFFF),
            blurRadius: 15,
            offset: Offset(-5, -5),
          ),
          BoxShadow(
            color: Color(0x224475B9),
            blurRadius: 23,
            offset: Offset(6, 10),
          ),
        ],
      ),
      child: Material(
        type: MaterialType.transparency,
        borderRadius: corners,
        clipBehavior: Clip.antiAlias,
        child: child,
      ),
    );
  }
}

class _AuthHeading extends StatelessWidget {
  const _AuthHeading({required this.title, this.message});

  final String title;
  final String? message;

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    final titleStyle = MediaQuery.textScalerOf(context).scale(16) > 20
        ? type.headlineMedium
        : type.displaySmall;
    return Column(
      children: [
        const _RaisedAuthSurface(
          radius: 31,
          child: Padding(
            padding: EdgeInsets.all(AppSpace.medium),
            child: OralynLogo(size: 62),
          ),
        ),
        const SizedBox(height: AppSpace.section),
        Semantics(
          header: true,
          child: Text(title, style: titleStyle, textAlign: TextAlign.center),
        ),
        if (message != null) ...[
          const SizedBox(height: AppSpace.small),
          Text(message!,
              textAlign: TextAlign.center,
              style: type.bodyMedium?.copyWith(
                color: AppColors.secondaryText,
              )),
        ],
      ],
    );
  }
}

class _AuthScaffold extends StatelessWidget {
  const _AuthScaffold({
    required this.title,
    required this.child,
    this.message,
    this.footer,
    this.showBackButton = true,
    this.frameChild = true,
  });

  final String title;
  final String? message;
  final Widget child;
  final Widget? footer;
  final bool showBackButton;
  final bool frameChild;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: showBackButton
            ? _authAppBar(
                leading: BackButton(onPressed: () {
                  final navigator = Navigator.of(context);
                  if (navigator.canPop()) {
                    navigator.pop();
                  } else {
                    navigator.pushReplacementNamed(AppRoutes.authChoice);
                  }
                }),
              )
            : null,
        body: _AuthPage(children: [
          _AuthHeading(title: title, message: message),
          const SizedBox(height: AppSpace.section),
          if (frameChild)
            _RaisedAuthSurface(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(AppSpace.medium,
                    AppSpace.medium, AppSpace.medium, AppSpace.gap),
                child: child,
              ),
            )
          else
            child,
          if (footer != null) ...[
            const SizedBox(height: AppSpace.small),
            Center(child: footer!),
          ],
        ]),
      );
}
