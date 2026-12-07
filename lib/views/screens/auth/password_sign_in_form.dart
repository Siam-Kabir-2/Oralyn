import 'package:clerk_auth/clerk_auth.dart' as clerk;
import 'package:clerk_flutter/clerk_flutter.dart';
import 'package:clerk_flutter/src/utils/localization_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_tokens.dart';
import 'auth_button.dart';
import 'auth_form_controls.dart';
import 'auth_recovery_panel.dart';
import 'auth_sign_in_panel.dart';
import 'google_auth_button.dart';
import 'registration_panel.dart';

class PasswordSignInForm extends StatefulWidget {
  const PasswordSignInForm({super.key});

  @override
  State<PasswordSignInForm> createState() => _PasswordSignInFormState();
}

class _PasswordSignInFormState extends State<PasswordSignInForm> {
  final _form = GlobalKey<FormState>();
  final _identifier = TextEditingController();
  final _password = TextEditingController();
  bool _submitting = false;
  bool _hidePassword = true;
  bool _useClerkPanel = false;
  bool _finishGoogleRegistration = false;
  String? _error;

  @override
  void dispose() {
    _identifier.dispose();
    _password.dispose();
    super.dispose();
  }

  void _showError(clerk.ClerkError error) {
    if (!mounted) return;
    final text = error.code == clerk.ClerkErrorCode.externalError
        ? 'Could not connect to sign in. Try again.'
        : error.localizedMessage(ClerkAuth.localizationsOf(context));
    setState(() => _error = text);
  }

  void _openClerkPanel() {
    _password.clear();
    setState(() => _useClerkPanel = true);
  }

  Future<void> _submit(ClerkAuthState auth) async {
    if (_submitting || !_form.currentState!.validate()) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _submitting = true;
      _error = null;
    });
    final identifier = _identifier.text.trim();
    await auth.safelyCall(
      context,
      () => auth.attemptSignIn(
        strategy: clerk.Strategy.password,
        identifier: identifier,
        password: _password.text,
      ),
      onError: _showError,
    );
    if (!mounted) return;
    setState(() => _submitting = false);
    if (auth.isSignedIn) {
      TextInput.finishAutofillContext();
      return;
    }

    // Password entry stays here so a failed attempt can be corrected.
    // The SDK owns any challenge returned after the password submission.
    final signIn = auth.signIn;
    if (signIn != null &&
        signIn.identifier?.toLowerCase() == identifier.toLowerCase() &&
        signIn.needsFactor) {
      final factors = signIn.supportedFirstFactors;
      if (signIn.needsFirstFactor &&
          factors.any((factor) => factor.strategy.isEnterpriseSSO)) {
        _password.clear();
        await auth.ssoSignIn(context, clerk.Strategy.enterpriseSSO,
            onError: _showError);
      } else if (!signIn.needsFirstFactor ||
          !factors.any((factor) => factor.strategy.isPassword)) {
        _openClerkPanel();
        return;
      }
    }
    if (mounted && !auth.isSignedIn && _error == null) {
      setState(() =>
          _error = 'Could not sign in. Check your details and try again.');
    }
  }

  Future<void> _returnToPassword(ClerkAuthState auth) async {
    final reset = await auth.safelyCall(context, () async {
      await auth.resetClient();
      return true;
    });
    if (reset == true && mounted) {
      setState(() {
        _useClerkPanel = false;
        _finishGoogleRegistration = false;
        _error = null;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ClerkAuth.of(context);
    final env = auth.env;
    final identifiers = env.identificationStrategies;
    final allowsEmail = identifiers.contains(clerk.Strategy.emailAddress);
    final allowsUsername = identifiers.contains(clerk.Strategy.username);
    final canUsePassword =
        env.hasPasswordStrategy && (allowsEmail || allowsUsername);
    final googleButton = GoogleAuthButton(
      label: 'Continue with Google',
      enabled: !_submitting,
      onBusyChanged: (busy) => setState(() => _submitting = busy),
      onVerifySignIn: _openClerkPanel,
      onFinishRegistration: () {
        _password.clear();
        setState(() => _finishGoogleRegistration = true);
      },
    );
    final errorMessage = _error;
    final errorNotice = errorMessage == null
        ? null
        : Semantics(
            liveRegion: true,
            child: Text(
              errorMessage,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: AppColors.danger,
                  ),
            ),
          );
    if (_finishGoogleRegistration || _useClerkPanel || !canUsePassword) {
      return ClerkErrorListener(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (_finishGoogleRegistration)
              const RegistrationPanel()
            else
              const AuthSignInPanel(),
            if (canUsePassword || _finishGoogleRegistration || _useClerkPanel)
              TextButton(
                onPressed: () => _returnToPassword(auth),
                child: Text(canUsePassword
                    ? 'Use password sign-in'
                    : 'Back to sign-in'),
              ),
            if (!_finishGoogleRegistration && !_useClerkPanel) googleButton,
          ],
        ),
      );
    }

    final identifierLabel = allowsEmail
        ? (allowsUsername ? 'Email or username' : 'Email address')
        : 'Username';
    final canReset =
        env.config.firstFactors.any((strategy) => strategy.isPasswordResetter);
    final hasAlternatives = identifiers.contains(clerk.Strategy.phoneNumber) ||
        env.supportsPasskeys ||
        env.config.firstFactors.any(
          (strategy) => !strategy.isPassword && !strategy.isPasswordResetter,
        );

    return ClerkErrorListener(
      handler: (_, error) => _showError(error),
      child: AutofillGroup(
        onDisposeAction: AutofillContextAction.cancel,
        child: Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _SignInField(
                label: identifierLabel,
                icon: allowsEmail && !allowsUsername
                    ? Icons.mail_outline_rounded
                    : Icons.person_outline_rounded,
                controller: _identifier,
                keyboardType: allowsUsername
                    ? TextInputType.text
                    : TextInputType.emailAddress,
                autofillHints: const [
                  AutofillHints.username,
                  AutofillHints.email
                ],
                textInputAction: TextInputAction.next,
                enabled: !_submitting,
                validator: (value) => (value ?? '').trim().isEmpty
                    ? 'Enter your ${identifierLabel.toLowerCase()}.'
                    : null,
              ),
              const SizedBox(height: AppSpace.gap),
              _SignInField(
                label: 'Password',
                icon: Icons.lock_outline_rounded,
                controller: _password,
                obscureText: _hidePassword,
                keyboardType: TextInputType.visiblePassword,
                autofillHints: const [AutofillHints.password],
                textInputAction: TextInputAction.done,
                enabled: !_submitting,
                onSubmitted: (_) => _submit(auth),
                validator: (value) =>
                    (value ?? '').isEmpty ? 'Enter your password.' : null,
                suffix: AuthPasswordVisibility(
                  obscured: _hidePassword,
                  onPressed: () =>
                      setState(() => _hidePassword = !_hidePassword),
                ),
              ),
              if (canReset)
                Align(
                  alignment: AlignmentDirectional.centerEnd,
                  child: TextButton(
                    onPressed: _submitting
                        ? null
                        : () => AuthRecoveryPanel.show(context),
                    child: const Text('Reset password'),
                  ),
                )
              else
                const SizedBox(height: AppSpace.medium),
              if (errorNotice != null) ...[
                errorNotice,
                const SizedBox(height: AppSpace.gap),
              ],
              AuthPrimaryButton(
                label: _submitting ? 'Signing in…' : 'Sign in',
                showArrow: true,
                busy: _submitting,
                onPressed: _submitting ? null : () => _submit(auth),
              ),
              googleButton,
              if (hasAlternatives) ...[
                const SizedBox(height: AppSpace.small),
                Center(
                  child: TextButton(
                    onPressed: _submitting ? null : _openClerkPanel,
                    child: const Text('Other sign-in options'),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _SignInField extends StatelessWidget {
  const _SignInField({
    required this.label,
    required this.icon,
    required this.controller,
    required this.enabled,
    required this.keyboardType,
    required this.textInputAction,
    required this.autofillHints,
    required this.validator,
    this.obscureText = false,
    this.suffix,
    this.onSubmitted,
  });

  final String label;
  final IconData icon;
  final TextEditingController controller;
  final bool enabled;
  final TextInputType keyboardType;
  final TextInputAction textInputAction;
  final Iterable<String> autofillHints;
  final FormFieldValidator<String> validator;
  final bool obscureText;
  final Widget? suffix;
  final ValueChanged<String>? onSubmitted;

  @override
  Widget build(BuildContext context) => TextFormField(
        controller: controller,
        enabled: enabled,
        obscureText: obscureText,
        keyboardType: keyboardType,
        textInputAction: textInputAction,
        autofillHints: autofillHints,
        enableSuggestions: false,
        autocorrect: false,
        validator: validator,
        onFieldSubmitted: onSubmitted,
        decoration: authInputDecoration(
          label: label,
          icon: icon,
          suffix: suffix,
        ),
      );
}
