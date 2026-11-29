import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:oralyn/services/care_service.dart';
import 'package:oralyn/views/widgets/sandbox_checkout.dart';

const _paymentId = 'aaaaaaaa-0000-4000-8000-000000000001';
final _gateway = Uri.parse('https://sandbox.sslcommerz.com/checkout');

SandboxCheckoutReceipt _receipt(SandboxCheckoutState state) =>
    SandboxCheckoutReceipt(
      id: _paymentId,
      amountMinor: 52751,
      state: state,
      checkoutUri: state == SandboxCheckoutState.open ? _gateway : null,
    );

void main() {
  testWidgets('returning from the browser verifies payment without relaunching',
      (tester) async {
    final launch = Completer<bool>();
    final launched = <Uri>[];
    final reads = <String>[];
    await tester.pumpWidget(MaterialApp(
      home: SandboxCheckoutScreen(
        receipt: _receipt(SandboxCheckoutState.open),
        launchCheckout: (url) {
          launched.add(url);
          return launch.future;
        },
        readReceipt: (id) async {
          reads.add(id);
          return _receipt(reads.length == 1
              ? SandboxCheckoutState.open
              : SandboxCheckoutState.paid);
        },
      ),
    ));
    expect(launched, [_gateway]);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
    launch.complete(true);
    await tester.pump(const Duration(seconds: 9));
    expect(reads, isEmpty);

    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pump();
    expect(reads, [_paymentId]);
    expect(
        find.text('Waiting for sandbox payment verification.'), findsOneWidget);
    await tester.pump(const Duration(seconds: 3));
    await tester.pump();
    expect(reads, [_paymentId, _paymentId]);
    expect(find.text('Sandbox payment verified.'), findsOneWidget);
    expect(find.text('Open SSLCommerz'), findsNothing);
    await tester.pump(const Duration(seconds: 30));
    expect(reads.length, 2);
    expect(launched.length, 1);
  });

  testWidgets(
      'an inaccessible receipt clears the payment details and stops polling',
      (tester) async {
    var reads = 0;
    await tester.pumpWidget(MaterialApp(
      home: SandboxCheckoutScreen(
        receipt: _receipt(SandboxCheckoutState.creating),
        readReceipt: (_) async {
          reads++;
          throw const CareException('This payment is unavailable.',
              statusCode: 404);
        },
      ),
    ));
    await tester.pump();
    expect(find.text('This payment is unavailable.'), findsOneWidget);
    expect(find.text('BDT 527.51'), findsNothing);
    expect(find.text('Check payment status'), findsNothing);
    await tester.pump(const Duration(seconds: 30));
    expect(reads, 1);
  });
}
