// Adapted from clerk_flutter 0.0.18-beta, ui/clerk_phone_number_form_field.dart.
// Oralyn applies the shared auth appearance to the Clerk flow.
//
// MIT License
//
// Copyright (c) 2024 Clerk
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

import 'package:clerk_flutter/clerk_flutter.dart';
import 'package:clerk_flutter/src/utils/identifier.dart';
import 'package:clerk_flutter/src/widgets/ui/common.dart';
import 'package:clerk_flutter/src/widgets/ui/input_label.dart';
import 'package:flutter/material.dart';
import 'package:phone_input/phone_input_package.dart';

/// A reusable and Clerk styled [TextFormField] for collecting phone numbers.
///
class AuthPhoneField extends StatelessWidget {
  /// Constructs a new [AuthPhoneField].
  const AuthPhoneField({
    super.key,
    required this.onChanged,
    this.onSubmit,
    this.label,
    this.isOptional = false,
    this.isMissing = false,
    this.initial,
    this.focusNode,
    this.trailing,
  });

  /// Report changes back to calling widget
  final ValueChanged<Identifier> onChanged;

  /// Report submission back to calling widget
  final ValueChanged<String>? onSubmit;

  /// Show label?
  final String? label;

  /// Is this field optional?
  final bool isOptional;

  /// Do we need to mark this field as required?
  final bool isMissing;

  /// initial value
  final String? initial;

  /// An optional focus node
  final FocusNode? focusNode;

  /// A widget for the end of the label
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        InputLabel(
          label: label,
          isRequired: isMissing,
          isOptional: isOptional,
          trailing: trailing,
        ),
        verticalMargin4,
        _PhoneInput(
          initial: initial,
          onChanged: onChanged,
          onSubmit: onSubmit,
          focusNode: focusNode,
        ),
      ],
    );
  }
}

class _PhoneInput extends StatefulWidget {
  const _PhoneInput({
    required this.initial,
    required this.onChanged,
    required this.onSubmit,
    required this.focusNode,
  });

  final String? initial;
  final ValueChanged<Identifier> onChanged;
  final ValueChanged<String>? onSubmit;
  final FocusNode? focusNode;

  @override
  State<_PhoneInput> createState() => _PhoneInputState();
}

class _PhoneInputState extends State<_PhoneInput> {
  static const _kIsoCode = 'phone_number.iso_code';

  late PhoneNumber _phoneNumber;

  // widget.initial is String ? PhoneNumber.parse(widget.initial!) : null;
  late bool _isValid = _valid(_phoneNumber);
  late IsoCode _isoCode;

  late Future<PhoneNumber> _phoneNumberFuture;

  @override
  void initState() {
    super.initState();
    _phoneNumberFuture = _getPhoneNumber();
  }

  Future<PhoneNumber> _getPhoneNumber() async {
    final persistor = ClerkAuth.of(context, listen: false).config.persistor;
    if (widget.initial case String initial when initial.isNotEmpty) {
      _phoneNumber = PhoneNumber.parse(initial);
      _isoCode = _phoneNumber.isoCode;
      persistor.write(_kIsoCode, _isoCode.name);
    } else {
      final isoCode = await persistor.read<String>(_kIsoCode) ?? 'US';
      _isoCode = IsoCode.fromJson(isoCode);
      _phoneNumber = PhoneNumber(isoCode: _isoCode, nsn: '');
    }

    return _phoneNumber;
  }

  Future<void> _checkIsoCode(IsoCode isoCode) async {
    if (_isoCode != isoCode) {
      _isoCode = isoCode;
      final persistor = ClerkAuth.of(context, listen: false).config.persistor;
      await persistor.write(_kIsoCode, isoCode.name);
    }
  }

  bool _valid(PhoneNumber? phoneNumber) =>
      // For debugging, since [PhoneNumber] won't validate Clerk test numbers:
      // phoneNumber?.international == '+XXXXXXXXX' ||
      phoneNumber?.isValid() == true;

  @override
  Widget build(BuildContext context) {
    return FutureBuilder(
      future: _phoneNumberFuture,
      builder: (context, snapshot) {
        final themeExtension = ClerkAuth.themeExtensionOf(context);

        if (snapshot.hasData == false) {
          return emptyWidget;
        }

        return PhoneInput(
          initialValue: _phoneNumber,
          defaultCountry: _isoCode,
          autovalidateMode: AutovalidateMode.always,
          showFlagInInput: true,
          flagSize: 16,
          focusNode: widget.focusNode,
          onChanged: (phoneNumber) {
            if (phoneNumber case PhoneNumber phoneNumber) {
              final valid = _valid(phoneNumber);
              if (valid != _isValid) setState(() => _isValid = valid);
              if (valid) {
                widget.onChanged(
                  PhoneNumberIdentifier(
                    phoneNumber.international,
                    phoneNumber.intlFormattedNsn,
                  ),
                );
              }
              _checkIsoCode(phoneNumber.isoCode);
            }
          },
          onSubmitted: widget.onSubmit,
          style: themeExtension.styles.inputText.copyWith(
            color: _isValid //
                ? themeExtension.colors.text
                : themeExtension.colors.error,
          ),
          decoration: const InputDecoration(
            errorStyle: TextStyle(
              color: Colors.transparent,
              height: 0.01,
            ), // weird hack because 0 doesn't work
            constraints: BoxConstraints(minHeight: 52),
          ),
          countrySelectorNavigator: const CountrySelectorNavigator.dialog(
            addFavoriteSeparator: true,
            favorites: [IsoCode.US, IsoCode.GB],
          ),
        );
      },
    );
  }
}
