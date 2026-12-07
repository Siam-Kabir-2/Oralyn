import 'package:clerk_flutter/clerk_flutter.dart';
import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_tokens.dart';
import 'auth_button.dart';

String? minimumPasswordError(String? password) =>
    password != null && password.runes.length < 8
        ? 'Use at least 8 characters.'
        : null;

InputDecoration authInputDecoration({
  String? label,
  IconData? icon,
  String? hint,
  Widget? suffix,
  String? errorText,
}) =>
    InputDecoration(
      labelText: label,
      hintText: hint,
      prefixIcon: icon == null ? null : Icon(icon),
      suffixIcon: suffix,
      errorText: errorText,
    );

class AuthPasswordVisibility extends StatelessWidget {
  const AuthPasswordVisibility({
    super.key,
    required this.obscured,
    required this.onPressed,
  });

  final bool obscured;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => IconButton(
        tooltip: obscured ? 'Show password' : 'Hide password',
        onPressed: onPressed,
        color: AppColors.secondaryText,
        icon: Icon(
          obscured ? Icons.visibility_off_outlined : Icons.visibility_outlined,
        ),
      );
}

class AuthChallengeField extends StatefulWidget {
  const AuthChallengeField({
    super.key,
    this.label,
    this.hint,
    this.initial,
    this.focusNode,
    this.autofocus = false,
    this.obscureText,
    this.keyboardType,
    this.onObscure,
    this.onChanged,
    this.onSubmit,
    this.trailing,
  });

  final String? label;
  final String? hint;
  final String? initial;
  final FocusNode? focusNode;
  final bool autofocus;
  final bool? obscureText;
  final TextInputType? keyboardType;
  final VoidCallback? onObscure;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmit;
  final Widget? trailing;

  @override
  State<AuthChallengeField> createState() => _AuthChallengeFieldState();
}

class _AuthChallengeFieldState extends State<AuthChallengeField> {
  late bool _obscured = widget.obscureText ?? false;

  @override
  void didUpdateWidget(covariant AuthChallengeField oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.obscureText != widget.obscureText) {
      _obscured = widget.obscureText ?? false;
    }
  }

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextFormField(
            initialValue: widget.initial,
            focusNode: widget.focusNode,
            autofocus: widget.autofocus,
            obscureText: _obscured,
            autocorrect: false,
            enableSuggestions: false,
            keyboardType: widget.keyboardType ??
                (widget.obscureText != null
                    ? TextInputType.visiblePassword
                    : null),
            onChanged: widget.onChanged,
            onFieldSubmitted: widget.onSubmit,
            decoration: authInputDecoration(
              label: widget.label,
              hint: widget.hint,
              icon: widget.obscureText != null
                  ? Icons.lock_outline_rounded
                  : widget.keyboardType == TextInputType.emailAddress
                      ? Icons.mail_outline_rounded
                      : Icons.key_outlined,
              suffix: widget.obscureText == null
                  ? null
                  : AuthPasswordVisibility(
                      obscured: _obscured,
                      onPressed: widget.onObscure ??
                          () => setState(() => _obscured = !_obscured),
                    ),
            ),
          ),
          if (widget.trailing != null) ...[
            const SizedBox(height: AppSpace.small),
            Align(
                alignment: AlignmentDirectional.centerEnd,
                child: widget.trailing!),
          ],
        ],
      );
}

class AuthFlowActions extends StatelessWidget {
  const AuthFlowActions(
      {super.key,
      required this.onContinue,
      required this.onBack,
      this.onResend});

  final VoidCallback? onContinue;
  final VoidCallback? onBack;
  final VoidCallback? onResend;

  @override
  Widget build(BuildContext context) {
    final labels = ClerkAuth.localizationsOf(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (onContinue != null)
          AuthPrimaryButton(
            onPressed: onContinue,
            label: labels.cont,
            showArrow: true,
          ),
        if (onResend != null)
          Center(
              child:
                  TextButton(onPressed: onResend, child: Text(labels.resend))),
        if (onBack != null) ...[
          if (onContinue != null || onResend != null)
            const SizedBox(height: AppSpace.small),
          OutlinedButton(onPressed: onBack, child: Text(labels.back)),
        ],
      ],
    );
  }
}
