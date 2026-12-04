---
layout: ../../layouts/Legal.astro
lang: en
kind: privacy
title: Privacy Policy
description: How DoWeather handles the personal data of people who use the app and visit doweather.app, under Regulation (EU) 2016/679.
updated: 2026-12-04
---

This policy explains what personal data DoWeather processes, why, for how long and what your rights are. It covers the DoWeather app for iOS and Android (the "App") and the doweather.app website (the "Site"). It is provided under Articles 13 and 14 of Regulation (EU) 2016/679 ("GDPR") and Italian Legislative Decree 196/2003.

In short: we only ask for what we need to give you the right weather and advice. We do not sell your data, we show no ads, we do no commercial profiling, and the App contains no analytics or tracking tools.

## Data controller

**DOWEATHER S.R.L.**, Viale Gaetano Moreali 11, 41124 Modena (MO), Italy. VAT and Tax Code 04276500362.

For any privacy question, or to exercise your rights, write to [doweatherapp@gmail.com](mailto:doweatherapp@gmail.com) or by certified email (PEC) to [doweathersrl.mo@pec.it](mailto:doweathersrl.mo@pec.it).

## The doweather.app website

The Site is a static presentation page. It sets no cookies, uses no analytics or tracking pixels, loads nothing from third-party domains (even the fonts are served by the Site itself) and contains no forms.

The Site is hosted on GitHub Pages, a service of GitHub, Inc. (USA). Like any web server, GitHub receives your IP address and the technical details of the request (browser, page requested, date and time) to deliver pages and protect the service. It processes them independently under its own [privacy statement](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement). Legal basis: our legitimate interest in publishing the Site securely (Art. 6(1)(f) GDPR).

If you email us, we use your address and your message only to reply.

## Data the App processes

### Account

You sign in to the App with your email address: we send you a 6-digit code, no password. Your account is created the first time you confirm the code. We keep:

- your email address (or phone number, if sign-in by SMS becomes available);
- the display name you choose during setup;
- when the account was created and when setup was completed;
- technical sign-in data: a cryptographic hash of the code sent, the number of attempts, the IP address the code was requested from (for IPv6, the network part only), and session tokens, also stored only as hashes.

The tokens that keep you signed in stay on your device, in the system's protected keychain (Keychain on iOS, Keystore on Android).

### Location

Location lets us show you the weather, advice and places around you. The App reads it only if you grant permission in the operating system, and you can withdraw it at any time in your phone's settings.

- **While you use the App**: the App reads your location at balanced accuracy when you open it or return to it.
- **"Follow my location" (background)**: if you turn this on and grant "Always" access, the App updates your location even when it is closed, at most every 15 minutes and only after you have moved at least 1 km. On Android the system shows a notification while it is on. You can turn it off on the "You" tab.

On our servers we keep **only your device's latest location** (coordinates, plus the city, region and country worked out on your phone): each update replaces the previous one, and we keep no history of your movements. When you turn off "Follow my location", the device location is removed from your list of places.

To fetch weather data, coordinates are rounded before they are sent to outside providers: to about 1 km for weather and air quality, and to about 100 m for nearby places.

### Preferences and content you choose

- **Interests** chosen from a list (for example cycling, running, hiking, and who you go out with: alone, partner, friends, children, dog);
- **saved places**: up to 10 cities or locations, and the spots you save on the Smart Map (name, category, coordinates);
- **weather indicators** you choose to follow, including wellbeing ones (migraine risk, breathing, heat stress). These indicators are computed from weather data only: we collect no health data, and choosing an indicator says nothing about your health; it is just a display preference;
- **alerts you have already read**, so we don't show them again.

These stay only on your device and are not saved to your profile: your recent map searches, the layout of your weather tiles, the pollen types you care about (sent to the server only to filter forecasts, never stored) and your light or dark theme.

### Technical data

Our servers log the requests they receive (IP address, date and time, path requested, result) to run the service, limit abuse and fix problems. We do not use this data to profile you.

### What we do not process

The App does not access your contacts, phone calendar, photos, camera, microphone or health data. It contains no advertising, analytics, cross-app tracking or third-party crash reporting. We do not use your data for automated decisions that have legal effects on you.

## Why we process it, and on what basis

| Purpose | Data | Legal basis |
| --- | --- | --- |
| Create and manage your account, sign you in | email, codes, tokens, display name | performance of a contract (Art. 6(1)(b)) |
| Weather, advice and places where you are | location, saved places | consent given through the system permission (Art. 6(1)(a)) and performance of a contract |
| Personalise advice and indicators | interests, indicators, preferences | performance of a contract (Art. 6(1)(b)) |
| Security, abuse prevention, rate limits | IP address, request logs | legitimate interest (Art. 6(1)(f)) |
| Answer your requests | email and messages | performance of a contract or legitimate interest |
| Legal obligations and legal claims | data needed | legal obligation (Art. 6(1)(c)), legitimate interest (Art. 6(1)(f)) |

You can withdraw consent to location at any time in your device settings. Withdrawal does not affect processing carried out before it; without location you can still search for and save cities by hand.

## Who we share data with

We do not sell or rent your data. It is processed on our behalf, as processors (Art. 28 GDPR), only by the providers we need to run the service:

- the cloud provider that hosts the App's servers and database;
- the email delivery service that sends you your sign-in code (it receives your email address and the code).

For weather and places we query outside providers **without sending anything that identifies you**: the server sends only rounded coordinates or the text of a search, never your account, email or IP address.

- **Open-Meteo** (forecasts, air quality, city search);
- **OpenStreetMap / Overpass** (nearby places);
- **MeteoAlarm** (official alerts: no location data).

Some services are contacted directly by your phone, which therefore shares its IP address with them:

- **maps** are the system's own: Apple Maps on iOS, Google Maps on Android, under Apple's and Google's policies;
- **RainViewer** provides the radar images on the map;
- **the operating system's geocoding service** (Apple or Google) turns coordinates into a city name.

We may disclose data to authorities where the law requires it.

## Transfers outside the European Union

Some providers (for example GitHub, Apple, Google) may process data in the United States or other countries outside the European Economic Area. Such transfers rely on a European Commission adequacy decision (such as the EU-U.S. Data Privacy Framework for participating companies) or on standard contractual clauses approved by the Commission.

## How long we keep it

- **Account, preferences and saved places**: while your account is active. When you ask for deletion, we delete the account and all linked data within 30 days.
- **Device location**: only the latest, overwritten on every update and removed when you turn the feature off or delete your account.
- **Sign-in codes**: deleted within one hour.
- **Session tokens**: expire after 30 days without use and are then deleted; signing out revokes them at once.
- **Technical logs**: only as long as needed for security and troubleshooting.
- **Emails you send us**: as long as needed to handle your request.

## Your rights

At any time you can ask us to:

- access your data and get a copy (Art. 15);
- correct it (Art. 16);
- erase it, including your whole account (Art. 17);
- restrict its processing (Art. 18);
- receive it in a structured, machine-readable format (portability, Art. 20);
- object to processing based on legitimate interest (Art. 21);
- withdraw consent, without affecting earlier processing (Art. 7(3)).

Much of this you can do directly in the App: change your name, interests, places and indicators, turn off background location, sign out. To delete your account or exercise your other rights, email [doweatherapp@gmail.com](mailto:doweatherapp@gmail.com) from the address linked to your account: we reply within one month.

If you believe the processing breaches the GDPR, you can lodge a complaint with the Italian data protection authority, the [Garante per la protezione dei dati personali](https://www.garanteprivacy.it), or with the authority of the country where you live or work.

## Children

The App is not meant for children under 14. If you are under 14, you may use it only with the consent of a parent or guardian. If we learn that we have collected data from a child under 14 without that consent, we delete it.

## Security

Traffic between the App and our servers is encrypted (HTTPS). Codes and tokens are stored only as hashes, sign-in needs no password, and requests are rate-limited to prevent abuse. No system is 100% secure: if a breach affecting you occurs, we will notify you as the law requires.

## Changes

We may update this policy when the App, our providers or the law change. The date at the top shows the latest version. If the changes are significant, we will tell you in the App or by email before they apply.
