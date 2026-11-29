import 'package:clerk_auth/clerk_auth.dart' as clerk;
import 'package:clerk_flutter/clerk_flutter.dart';
import 'package:clerk_flutter/src/utils/localization_extensions.dart';
import 'package:clerk_flutter/src/widgets/authentication/clerk_forgotten_password_panel.dart';
import 'package:clerk_flutter/src/widgets/authentication/clerk_sign_in_panel.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_tokens.dart';

const _signInBlue = Color(0xFF2353C1);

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
    if (_useClerkPanel || !canUsePassword) {
      return ClerkErrorListener(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const ClerkSignInPanel(),
            if (canUsePassword)
              TextButton(
                onPressed: () => _returnToPassword(auth),
                child: const Text('Use password sign-in'),
              ),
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
                icon: Icons.person_outline_rounded,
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
                suffix: IconButton(
                  tooltip: _hidePassword ? 'Show password' : 'Hide password',
                  onPressed: () =>
                      setState(() => _hidePassword = !_hidePassword),
                  icon: Icon(_hidePassword
                      ? Icons.visibility_off_outlined
                      : Icons.visibility_outlined),
                ),
              ),
              if (canReset)
                Align(
                  alignment: AlignmentDirectional.centerEnd,
                  child: TextButton(
                    onPressed: _submitting
                        ? null
                        : () => ClerkForgottenPasswordPanel.show(context),
                    child: const Text('Reset password'),
                  ),
                )
              else
                const SizedBox(height: AppSpace.medium),
              if (_error case final String message) ...[
                Semantics(
                  liveRegion: true,
                  child: Text(
                    message,
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: AppColors.danger,
                        ),
                  ),
                ),
                const SizedBox(height: AppSpace.gap),
              ],
              _SignInButton(
                busy: _submitting,
                onPressed: _submitting ? null : () => _submit(auth),
              ),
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
  Widget build(BuildContext context) {
    const border = OutlineInputBorder(
      borderRadius: BorderRadius.all(Radius.circular(20)),
      borderSide: BorderSide(color: AppColors.controlOutline),
    );
    return DecoratedBox(
      decoration: const BoxDecoration(
        borderRadius: BorderRadius.all(Radius.circular(20)),
        boxShadow: [
          BoxShadow(
              color: Color(0xC9FFFFFF), blurRadius: 9, offset: Offset(-2, -3)),
          BoxShadow(
              color: Color(0x294379D1), blurRadius: 14, offset: Offset(3, 6)),
        ],
      ),
      child: TextFormField(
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
        decoration: InputDecoration(
          filled: true,
          fillColor: const Color(0xFFF3F7FF),
          labelText: label,
          prefixIcon: Icon(icon),
          suffixIcon: suffix,
          prefixIconColor: AppColors.secondaryText,
          suffixIconColor: AppColors.secondaryText,
          contentPadding: const EdgeInsetsDirectional.fromSTEB(16, 18, 16, 18),
          border: border,
          enabledBorder: border,
          focusedBorder: border.copyWith(
            borderSide: const BorderSide(color: _signInBlue, width: 1.5),
          ),
          errorBorder: border.copyWith(
            borderSide: const BorderSide(color: AppColors.danger),
          ),
          focusedErrorBorder: border.copyWith(
            borderSide: const BorderSide(color: AppColors.danger, width: 1.5),
          ),
        ),
      ),
    );
  }
}

class _SignInButton extends StatelessWidget {
  const _SignInButton({required this.busy, required this.onPressed});

  final bool busy;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: const BoxDecoration(
          borderRadius: BorderRadius.all(Radius.circular(32)),
          gradient: LinearGradient(
            colors: [Color(0xFF185DC4), Color(0xFF193CBA)],
          ),
          boxShadow: [
            BoxShadow(
                color: Color(0x77416FE5), blurRadius: 20, offset: Offset(0, 8)),
          ],
        ),
        child: FilledButton(
          onPressed: onPressed,
          style: FilledButton.styleFrom(
            backgroundColor: Colors.transparent,
            disabledBackgroundColor: Colors.transparent,
            foregroundColor: Colors.white,
            disabledForegroundColor: Colors.white,
            shadowColor: Colors.transparent,
            shape: const StadiumBorder(),
            minimumSize: const Size.fromHeight(56),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Flexible(child: Text(busy ? 'Signing in…' : 'Sign in')),
              const SizedBox(width: AppSpace.small),
              if (busy)
                const SizedBox.square(
                  dimension: 17,
                  child: CircularProgressIndicator(
                      color: Colors.white, strokeWidth: 2),
                )
              else
                const Icon(Icons.arrow_forward_rounded, size: 21),
            ],
          ),
        ),
      );
}
