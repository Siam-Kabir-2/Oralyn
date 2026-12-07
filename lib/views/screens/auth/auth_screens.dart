import 'dart:math' as math;

import 'package:clerk_flutter/clerk_flutter.dart';
import 'package:flutter/material.dart';

import '../../../core/routes/app_routes.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_tokens.dart';
import '../../widgets/common/app_components.dart';
import 'auth_artwork.dart';
import 'auth_button.dart';
import 'auth_recovery_panel.dart';
import 'auth_sign_in_panel.dart';
import 'google_auth_button.dart';
import 'password_sign_in_form.dart';
import 'registration_panel.dart';

typedef AuthSessionGate = Widget Function(String route, Widget signedOutView);

class AuthChoiceScreen extends StatefulWidget {
  const AuthChoiceScreen({
    super.key,
    this.initialRoute = AppRoutes.authChoice,
    this.sessionGate,
  });

  final String initialRoute;
  final AuthSessionGate? sessionGate;

  @override
  State<AuthChoiceScreen> createState() => _AuthChoiceScreenState();
}

class _AuthChoiceScreenState extends State<AuthChoiceScreen>
    with SingleTickerProviderStateMixin {
  static const _rolePicker = '/choose-role/professional';
  static const _slideDuration = Duration(milliseconds: 500);

  late String _route = widget.initialRoute;
  late final AnimationController _panel = AnimationController(
    vsync: this,
    duration: _slideDuration,
    value: _route == AppRoutes.authChoice ? 0 : 1,
  )..addStatusListener(_completeExit);
  late final _panelOffset = _panel.drive(
    Tween(begin: const Offset(0, 1), end: Offset.zero)
        .chain(CurveTween(curve: AppMotion.curve)),
  );
  late final _welcomeExit = _panel.drive(
    CurveTween(curve: const Interval(0, .66, curve: AppMotion.curve)),
  );
  late final _welcomeFade = ReverseAnimation(_welcomeExit);
  late final _welcomeOffset = _welcomeExit.drive(
    Tween(begin: Offset.zero, end: const Offset(0, -.10)),
  );

  bool _closing = false;
  bool _fromRolePicker = false;

  bool get _isWelcome => _route == AppRoutes.authChoice;
  bool get _enteredDirectly => widget.initialRoute != AppRoutes.authChoice;

  @override
  void dispose() {
    _panel.dispose();
    super.dispose();
  }

  void _completeExit(AnimationStatus status) {
    if (status == AnimationStatus.dismissed && _closing) {
      setState(() {
        _route = AppRoutes.authChoice;
        _closing = false;
        _fromRolePicker = false;
      });
    }
  }

  void _open(String route) {
    if (_closing || route == _route) return;
    FocusManager.instance.primaryFocus?.unfocus();
    final wasWelcome = _isWelcome;
    setState(() {
      if (_route == _rolePicker) _fromRolePicker = true;
      _route = route;
    });
    if (wasWelcome) {
      if (AppMotion.enabledOf(context)) {
        _panel.forward();
      } else {
        _panel.value = 1;
      }
    }
  }

  void _back({bool system = false}) {
    if (_closing) return;
    final navigator = Navigator.of(context);
    if (system && MediaQuery.viewInsetsOf(context).bottom > 0) {
      FocusManager.instance.primaryFocus?.unfocus();
      return;
    }
    if (_isWelcome || (_enteredDirectly && navigator.canPop())) {
      navigator.maybePop();
      return;
    }
    if (_fromRolePicker && _route != _rolePicker) {
      _open(_rolePicker);
      return;
    }
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() => _closing = true);
    if (AppMotion.enabledOf(context)) {
      _panel.reverse();
    } else {
      _panel.value = 0;
    }
  }

  @override
  Widget build(BuildContext context) {
    final canLeave = _isWelcome ||
        (_enteredDirectly &&
            Navigator.canPop(context) &&
            MediaQuery.viewInsetsOf(context).bottom == 0);
    final showBack = !_isWelcome || Navigator.canPop(context);
    final frame = PopScope<Object?>(
      canPop: canLeave && !_closing,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _back(system: true);
      },
      child: _AuthViewport(
        welcome: ExcludeFocus(
          excluding: !_isWelcome,
          child: IgnorePointer(
            ignoring: !_isWelcome,
            child: SlideTransition(
              position: _welcomeOffset,
              child: FadeTransition(
                opacity: _welcomeFade,
                child: _Welcome(
                  onLogin: () => _open(AppRoutes.login),
                  onRegister: () => _open(AppRoutes.register),
                  onProfessionalAccess: () => _open(_rolePicker),
                ),
              ),
            ),
          ),
        ),
        back: showBack
            ? BackButton(
                color: AppColors.primaryDark,
                onPressed: _closing ? null : () => _back(),
              )
            : null,
        panel: _isWelcome
            ? null
            : SlideTransition(
                position: _panelOffset,
                child: ExcludeFocus(
                  excluding: _closing,
                  child: IgnorePointer(
                    ignoring: _closing,
                    child: _AuthPanel(
                      stage: _route,
                      child: _panelContent(),
                    ),
                  ),
                ),
              ),
      ),
    );
    final routeForSession =
        _route == _rolePicker ? AppRoutes.authChoice : _route;
    return widget.sessionGate?.call(routeForSession, frame) ?? frame;
  }

  Widget _panelContent() => switch (_route) {
        _rolePicker => _PanelContent(
            title: 'Professional access',
            message: 'Sign in with the account you use for your workspace.',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _ProfessionalOption(
                  icon: Icons.badge_outlined,
                  label: 'Continue as Doctor',
                  onPressed: () => _open(AppRoutes.doctorLogin),
                ),
                const SizedBox(height: AppSpace.small),
                _ProfessionalOption(
                  icon: Icons.person_add_outlined,
                  label: 'Apply as Doctor',
                  onPressed: () => _open(AppRoutes.doctorRegister),
                ),
              ],
            ),
          ),
        AppRoutes.register || AppRoutes.doctorRegister => _PanelContent(
            title: _route == AppRoutes.doctorRegister
                ? 'Create a Doctor account'
                : 'Create your account',
            message: _route == AppRoutes.doctorRegister
                ? 'Verify your email to continue to professional registration.'
                : 'Set up your account to keep track of your screenings.',
            footer: TextButton(
              onPressed: () => _open(_route == AppRoutes.doctorRegister
                  ? AppRoutes.doctorLogin
                  : AppRoutes.login),
              child: const Text('Already have an account? Sign in',
                  textAlign: TextAlign.center),
            ),
            child: const ClerkErrorListener(child: _RegistrationAccess()),
          ),
        AppRoutes.forgotPassword => _PanelContent(
            title: 'Reset password',
            message:
                'Use your Oralyn email address to request a recovery code.',
            footer: TextButton(
              onPressed: () => _open(AppRoutes.login),
              child: const Text('Back to sign in'),
            ),
            child: Builder(
              builder: (context) => AuthPrimaryButton(
                onPressed: () => AuthRecoveryPanel.show(context),
                label: 'Enter recovery email',
              ),
            ),
          ),
        _ => _PanelContent(
            title: _route == AppRoutes.doctorLogin
                ? 'Doctor sign in'
                : 'Welcome back',
            message: _route == AppRoutes.doctorLogin
                ? 'Access your cases and clinical reviews.'
                : 'Sign in to access your screenings and care.',
            footer: TextButton(
              onPressed: () => _open(_route == AppRoutes.doctorLogin
                  ? AppRoutes.doctorRegister
                  : AppRoutes.register),
              child: Text(
                _route == AppRoutes.doctorLogin
                    ? 'Apply as Doctor'
                    : 'Create a patient account',
                textAlign: TextAlign.center,
              ),
            ),
            child: const PasswordSignInForm(),
          ),
      };
}

class _RegistrationAccess extends StatefulWidget {
  const _RegistrationAccess();

  @override
  State<_RegistrationAccess> createState() => _RegistrationAccessState();
}

class _RegistrationAccessState extends State<_RegistrationAccess> {
  bool _googleBusy = false;
  bool _finishGoogleRegistration = false;
  bool _verifyExistingAccount = false;

  @override
  Widget build(BuildContext context) {
    final auth = ClerkAuth.of(context);
    if (_verifyExistingAccount) return const AuthSignInPanel();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (_googleBusy || (!_finishGoogleRegistration && auth.signUp == null))
          GoogleAuthButton(
            label: 'Sign up with Google',
            onBusyChanged: (busy) => setState(() => _googleBusy = busy),
            onVerifySignIn: () => setState(() => _verifyExistingAccount = true),
            onFinishRegistration: () =>
                setState(() => _finishGoogleRegistration = true),
          ),
        IgnorePointer(
          ignoring: _googleBusy,
          child: RegistrationPanel(key: ValueKey(_finishGoogleRegistration)),
        ),
      ],
    );
  }
}

class _ProfessionalOption extends StatelessWidget {
  const _ProfessionalOption({
    required this.icon,
    required this.label,
    required this.onPressed,
  });

  final IconData icon;
  final String label;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => OutlinedButton(
        onPressed: onPressed,
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.primaryDark,
          minimumSize: const Size(0, 52),
          side: const BorderSide(color: AppColors.controlOutline),
        ),
        child: Row(
          children: [
            Icon(icon, size: 20),
            const SizedBox(width: AppSpace.small),
            Expanded(child: Text(label)),
            const Icon(Icons.chevron_right_rounded, size: 20),
          ],
        ),
      );
}

class ExpiredSessionScreen extends StatelessWidget {
  const ExpiredSessionScreen({super.key});

  @override
  Widget build(BuildContext context) => _AuthViewport(
        panel: _AuthPanel(
          stage: 'expired-session',
          child: _PanelContent(
            title: 'Session ended',
            message: 'Sign in again to continue your screening.',
            child: AuthPrimaryButton(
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
                      content:
                          Text('Could not reset the session. Please retry.'),
                    ));
                  }
                }
              },
              label: 'Sign in again',
            ),
          ),
        ),
      );
}

class _AuthViewport extends StatelessWidget {
  const _AuthViewport({this.welcome, this.panel, this.back});

  final Widget? welcome;
  final Widget? panel;
  final Widget? back;

  @override
  Widget build(BuildContext context) {
    final keyboard = MediaQuery.viewInsetsOf(context).bottom;
    return Scaffold(
      resizeToAvoidBottomInset: false,
      body: Stack(
        fit: StackFit.expand,
        children: [
          const AuthBackdrop(),
          SafeArea(
            bottom: false,
            child: LayoutBuilder(
              builder: (context, bounds) {
                final header = keyboard > 0
                    ? (back == null ? 0.0 : 52.0)
                    : math.max(56.0, bounds.maxHeight * .13);
                return Stack(
                  fit: StackFit.expand,
                  children: [
                    if (welcome != null) welcome!,
                    if (keyboard == 0)
                      const PositionedDirectional(
                        top: AppSpace.medium,
                        start: 60,
                        end: 60,
                        child: Center(child: _AuthBrandMark()),
                      ),
                    if (panel != null)
                      _PlacedAuthPanel(
                        keyboard: keyboard,
                        maxHeight:
                            math.max(0, bounds.maxHeight - keyboard - header),
                        child: panel!,
                      ),
                    if (back != null)
                      PositionedDirectional(
                        top: AppSpace.small,
                        start: AppSpace.small,
                        child: back!,
                      ),
                  ],
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _AuthBrandMark extends StatelessWidget {
  const _AuthBrandMark();

  @override
  Widget build(BuildContext context) => Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const OralynLogo(size: 36),
          const SizedBox(width: AppSpace.small),
          Flexible(
            child: Text('Oralyn',
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w800,
                      color: AppColors.brandNavy,
                    )),
          ),
        ],
      );
}

class _PlacedAuthPanel extends StatelessWidget {
  const _PlacedAuthPanel({
    required this.keyboard,
    required this.maxHeight,
    required this.child,
  });

  final double keyboard;
  final double maxHeight;
  final Widget child;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.only(bottom: keyboard),
        child: Align(
          alignment: Alignment.bottomCenter,
          child: ConstrainedBox(
            constraints: BoxConstraints(maxWidth: 520, maxHeight: maxHeight),
            child: child,
          ),
        ),
      );
}

class _Welcome extends StatelessWidget {
  const _Welcome({
    required this.onLogin,
    required this.onRegister,
    required this.onProfessionalAccess,
  });

  final VoidCallback onLogin;
  final VoidCallback onRegister;
  final VoidCallback onProfessionalAccess;

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    return LayoutBuilder(
      builder: (context, viewport) {
        final bottom = MediaQuery.paddingOf(context).bottom;
        final breakpoint = viewport.maxHeight < 640;
        final artworkHeight = math.min(
          viewport.maxWidth * .77,
          (viewport.maxHeight * .33).clamp(128.0, 248.0),
        );
        return SingleChildScrollView(
          child: Align(
            alignment: Alignment.topCenter,
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: 460,
                minHeight: viewport.maxHeight,
              ),
              child: Padding(
                padding: EdgeInsets.fromLTRB(
                    AppSpace.section,
                    breakpoint ? 18 : 28,
                    AppSpace.section,
                    AppSpace.medium + bottom),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const SizedBox(height: 36),
                    Padding(
                      padding: const EdgeInsets.symmetric(
                          vertical: AppSpace.section),
                      child: Column(
                        children: [
                          Semantics(
                            header: true,
                            child: Text('Welcome to Oralyn',
                                textAlign: TextAlign.center,
                                style: type.displaySmall?.copyWith(
                                  color: AppColors.brandNavy,
                                  fontWeight: FontWeight.w800,
                                )),
                          ),
                          const SizedBox(height: AppSpace.small),
                          Text(
                            'Screen changes inside your mouth and keep track of your oral health.',
                            textAlign: TextAlign.center,
                            style: type.bodyMedium
                                ?.copyWith(color: AppColors.primaryDark),
                          ),
                          const SizedBox(height: AppSpace.gap),
                          AuthScreeningIllustration(height: artworkHeight),
                        ],
                      ),
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        AuthPrimaryButton(
                          onPressed: onRegister,
                          label: 'Create account',
                        ),
                        const SizedBox(height: AppSpace.gap),
                        OutlinedButton(
                          onPressed: onLogin,
                          style: OutlinedButton.styleFrom(
                            backgroundColor: AppColors.surface,
                            foregroundColor: AppColors.primaryDark,
                            minimumSize: const Size.fromHeight(52),
                            side:
                                const BorderSide(color: AppColors.primaryDark),
                          ),
                          child: const Text('Log in'),
                        ),
                        const SizedBox(height: AppSpace.micro),
                        TextButton(
                          onPressed: onProfessionalAccess,
                          child: const Text('Doctor access'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

class _AuthPanel extends StatefulWidget {
  const _AuthPanel({required this.stage, required this.child});

  final String stage;
  final Widget child;

  @override
  State<_AuthPanel> createState() => _AuthPanelState();
}

class _AuthPanelState extends State<_AuthPanel> {
  final _formKey = GlobalKey();

  @override
  Widget build(BuildContext context) {
    const corners = BorderRadius.vertical(top: Radius.circular(32));
    final theme = Theme.of(context);
    final animate = AppMotion.enabledOf(context);
    final content = Theme(
      key: _formKey,
      data: theme.copyWith(
        inputDecorationTheme: theme.inputDecorationTheme.copyWith(
          fillColor: AppColors.background,
        ),
      ),
      child: SingleChildScrollView(
        key: ValueKey(widget.stage),
        keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
        padding: EdgeInsets.fromLTRB(
          AppSpace.section,
          AppSpace.section,
          AppSpace.section,
          AppSpace.section + MediaQuery.paddingOf(context).bottom,
        ),
        child: TweenAnimationBuilder<double>(
          tween: Tween(begin: 0, end: 1),
          duration:
              AppMotion.durationOf(context, const Duration(milliseconds: 250)),
          curve: AppMotion.curve,
          builder: (context, opacity, content) =>
              Opacity(opacity: opacity, child: content),
          child: widget.child,
        ),
      ),
    );
    return DecoratedBox(
      decoration: const BoxDecoration(
        borderRadius: corners,
        boxShadow: [
          BoxShadow(
              color: Color(0x16023E8A), blurRadius: 28, offset: Offset(0, -5)),
        ],
      ),
      child: ClipRRect(
        borderRadius: corners,
        child: Material(
          color: AppColors.surface,
          child: animate
              ? AnimatedSize(
                  alignment: Alignment.topCenter,
                  duration: const Duration(milliseconds: 350),
                  curve: AppMotion.curve,
                  child: content,
                )
              : content,
        ),
      ),
    );
  }
}

class _PanelContent extends StatelessWidget {
  const _PanelContent({
    required this.title,
    required this.message,
    required this.child,
    this.footer,
  });

  final String title;
  final String message;
  final Widget child;
  final Widget? footer;

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text(
            title,
            textAlign: TextAlign.center,
            style: type.headlineMedium?.copyWith(fontWeight: FontWeight.w800),
          ),
        ),
        const SizedBox(height: AppSpace.small),
        Text(message,
            textAlign: TextAlign.center,
            style: type.bodyMedium?.copyWith(color: AppColors.secondaryText)),
        const SizedBox(height: AppSpace.section),
        child,
        if (footer != null) ...[
          const SizedBox(height: AppSpace.small),
          Center(child: footer!),
        ],
      ],
    );
  }
}
