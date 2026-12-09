export const DOCS_CODE_LANGUAGES = [
  { value: "csharp-httpclient", label: "C# - HttpClient", syntax: "csharp" },
  { value: "csharp-restsharp", label: "C# - RestSharp", syntax: "csharp" },
  { value: "curl-curl", label: "cURL - cURL", syntax: "bash" },
  { value: "dart-http", label: "Dart - http", syntax: "dart" },
  { value: "go-native", label: "Go - Native", syntax: "go" },
  { value: "http-http", label: "HTTP - HTTP", syntax: "http" },
  { value: "java-okhttp", label: "Java - OkHttp", syntax: "java" },
  { value: "java-unirest", label: "Java - Unirest", syntax: "java" },
  { value: "javascript-fetch", label: "JavaScript - Fetch", syntax: "javascript" },
  { value: "javascript-jquery", label: "JavaScript - jQuery", syntax: "javascript" },
  { value: "javascript-xhr", label: "JavaScript - XHR", syntax: "javascript" },
  { value: "c-libcurl", label: "C - libcurl", syntax: "c" },
  { value: "node-axios", label: "NodeJs - Axios", syntax: "javascript" },
  { value: "node-native", label: "NodeJs - Native", syntax: "javascript" },
  { value: "node-request", label: "NodeJs - Request", syntax: "javascript" },
  { value: "node-unirest", label: "NodeJs - Unirest", syntax: "javascript" },
  { value: "objective-c-nsurlsession", label: "Objective-C - NSURLSession", syntax: "objective-c" },
  { value: "ocaml-cohttp", label: "OCaml - Cohttp", syntax: "ocaml" },
  { value: "php-curl", label: "PHP - cURL", syntax: "php" },
  { value: "php-guzzle", label: "PHP - Guzzle", syntax: "php" },
  { value: "php-http-request2", label: "PHP - HTTP_Request2", syntax: "php" },
  { value: "php-pecl-http", label: "PHP - pecl_http", syntax: "php" },
  { value: "powershell-restmethod", label: "PowerShell - RestMethod", syntax: "powershell" },
  { value: "python-http-client", label: "Python - http.client", syntax: "python" },
  { value: "python-requests", label: "Python - Requests", syntax: "python" },
  { value: "r-httr", label: "R - httr", syntax: "r" },
  { value: "r-rcurl", label: "R - RCurl", syntax: "r" },
  { value: "ruby-net-http", label: "Ruby - Net::HTTP", syntax: "ruby" },
  { value: "shell-httpie", label: "Shell - Httpie", syntax: "bash" },
  { value: "shell-wget", label: "Shell - wget", syntax: "bash" },
  { value: "swift-urlsession", label: "Swift - URLSession", syntax: "swift" },
] as const;

export type DocsCodeLanguage = (typeof DOCS_CODE_LANGUAGES)[number]["value"];
export type DocsCodeFlow = "payin" | "payout";

export function getDocsCodeLanguageLabel(language: string): string {
  return DOCS_CODE_LANGUAGES.find((option) => option.value === language)?.syntax ?? language;
}

const REQUEST_EXAMPLES: Record<DocsCodeFlow, {
  endpoint: string;
  keyName: string;
  payload: Record<string, unknown>;
}> = {
  payin: {
    endpoint: "payin",
    keyName: "YOOKPAY_PAYIN_KEY",
    payload: {
      user_id: 99,
      country: "CM",
      operator: "MTN",
      phone: "237687194830",
      amount: 5000,
      name: "Jane Doe",
      email: "jane@example.com",
    },
  },
  payout: {
    endpoint: "payout",
    keyName: "YOOKPAY_PAYOUT_KEY",
    payload: {
      user_id: 99,
      country: "CM",
      operator: "MTN",
      phone: "237687194830",
      beneficiaryName: "Jane Doe",
      amount: 5000,
      feeBearer: "SENDER",
      metadata: { orderId: "REMBOURSEMENT-42" },
    },
  },
};

export function buildDocsCodeSample(
  language: DocsCodeLanguage,
  flow: DocsCodeFlow,
  apiBase: string,
): string {
  const { endpoint, keyName, payload } = REQUEST_EXAMPLES[flow];
  const origin = apiBase.replace(/\/+$/, "");
  const url = `${origin}/api/merchant/v1/${endpoint}`;
  const path = `/api/merchant/v1/${endpoint}`;
  const host = /^https?:\/\//i.test(origin)
    ? new URL(origin).host
    : "api.yookpay.com";
  const body = JSON.stringify(payload, null, 2);
  const compactBody = JSON.stringify(payload);
  const quotedBody = JSON.stringify(compactBody);
  const httpieFields = Object.entries(payload).map(([name, value]) => {
    if (typeof value === "number" || typeof value === "boolean") return `${name}:=${value}`;
    if (value && typeof value === "object") return `${name}:='${JSON.stringify(value)}'`;
    return `${name}='${String(value).replace(/'/g, "\\'")}'`;
  }).join(" \\\n  ");

  switch (language) {
    case "csharp-httpclient":
      return `using System;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;

var client = new HttpClient();
var apiKey = Environment.GetEnvironmentVariable("${keyName}");
var json = ${quotedBody};
using var content = new StringContent(json, Encoding.UTF8, "application/json");
client.DefaultRequestHeaders.Add("x-api-key", apiKey);
var response = await client.PostAsync("${url}", content);
var result = await response.Content.ReadAsStringAsync();
Console.WriteLine(result);`;

    case "csharp-restsharp":
      return `using System;
using RestSharp;

var client = new RestClient("${url}");
var request = new RestRequest("", Method.Post);
request.AddHeader("x-api-key", Environment.GetEnvironmentVariable("${keyName}")!);
request.AddStringBody(${quotedBody}, DataFormat.Json);
var response = await client.ExecuteAsync(request);
Console.WriteLine(response.Content);`;

    case "curl-curl":
      return `curl --request POST "${url}" \\
  --header "x-api-key: \${${keyName}}" \\
  --header "Content-Type: application/json" \\
  --data '${compactBody}'`;

    case "dart-http":
      return `import 'dart:io';
import 'package:http/http.dart' as http;

final response = await http.post(
  Uri.parse("${url}"),
  headers: {
    "x-api-key": Platform.environment["${keyName}"]!,
    "Content-Type": "application/json",
  },
  body: ${quotedBody},
);
print(response.body);`;

    case "go-native":
      return `package main

import (
  "fmt"
  "io"
  "net/http"
  "os"
  "strings"
)

func main() {
  body := strings.NewReader(${quotedBody})
  req, _ := http.NewRequest(http.MethodPost, "${url}", body)
  req.Header.Set("x-api-key", os.Getenv("${keyName}"))
  req.Header.Set("Content-Type", "application/json")
  res, err := http.DefaultClient.Do(req)
  if err != nil { panic(err) }
  defer res.Body.Close()
  result, _ := io.ReadAll(res.Body)
  fmt.Println(string(result))
}`;

    case "http-http":
      return `POST ${path} HTTP/1.1
Host: ${host}
x-api-key: <${keyName}>
Content-Type: application/json

${body}`;

    case "java-okhttp":
      return `import java.io.IOException;
import okhttp3.*;

OkHttpClient client = new OkHttpClient();
MediaType mediaType = MediaType.get("application/json");
RequestBody body = RequestBody.create(${quotedBody}, mediaType);
Request request = new Request.Builder()
    .url("${url}")
    .post(body)
    .addHeader("x-api-key", System.getenv("${keyName}"))
    .build();
try (Response response = client.newCall(request).execute()) {
    System.out.println(response.body().string());
}`;

    case "java-unirest":
      return `import kong.unirest.HttpResponse;
import kong.unirest.Unirest;

HttpResponse<String> response = Unirest.post("${url}")
    .header("x-api-key", System.getenv("${keyName}"))
    .header("Content-Type", "application/json")
    .body(${quotedBody})
    .asString();
System.out.println(response.getBody());`;

    case "javascript-fetch":
      return `// Keep this request in a trusted server-side runtime.
const response = await fetch("${url}", {
  method: "POST",
  headers: {
    "x-api-key": process.env.${keyName},
    "Content-Type": "application/json",
  },
  body: ${quotedBody},
});
const data = await response.json();
console.log(data);`;

    case "javascript-jquery":
      return `// Use only in a trusted server-side environment.
// Never expose a merchant API key in a browser bundle.
const apiKey = process.env.${keyName};

$.ajax({
  url: "${url}",
  method: "POST",
  headers: { "x-api-key": apiKey },
  contentType: "application/json",
  data: ${quotedBody},
}).done((data) => console.log(data));`;

    case "javascript-xhr":
      return `// Use only in a trusted server-side environment.
// Never expose a merchant API key in a browser bundle.
const xhr = new XMLHttpRequest();
xhr.open("POST", "${url}");
xhr.setRequestHeader("x-api-key", process.env.${keyName});
xhr.setRequestHeader("Content-Type", "application/json");
xhr.onload = () => console.log(xhr.responseText);
xhr.send(${quotedBody});`;

    case "c-libcurl":
      return `#include <curl/curl.h>
#include <stdio.h>
#include <stdlib.h>

int main(void) {
  CURL *curl = curl_easy_init();
  struct curl_slist *headers = NULL;
  headers = curl_slist_append(headers, "Content-Type: application/json");
  const char *key = getenv("${keyName}");
  char auth[256];
  snprintf(auth, sizeof(auth), "x-api-key: %s", key ? key : "");
  headers = curl_slist_append(headers, auth);
  curl_easy_setopt(curl, CURLOPT_URL, "${url}");
  curl_easy_setopt(curl, CURLOPT_POSTFIELDS, "${compactBody}");
  curl_easy_setopt(curl, CURLOPT_HTTPHEADER, headers);
  CURLcode result = curl_easy_perform(curl);
  curl_slist_free_all(headers);
  curl_easy_cleanup(curl);
  return result == CURLE_OK ? 0 : 1;
}`;

    case "node-axios":
      return `import axios from "axios";

const { data } = await axios.post(
  "${url}",
  ${quotedBody},
  {
    headers: {
      "x-api-key": process.env.${keyName},
      "Content-Type": "application/json",
    },
  },
);
console.log(data);`;

    case "node-native":
      return `const https = require("node:https");

const body = ${quotedBody};
const request = https.request("${url}", {
  method: "POST",
  headers: {
    "x-api-key": process.env.${keyName},
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(body),
  },
}, (response) => {
  let data = "";
  response.on("data", (chunk) => { data += chunk; });
  response.on("end", () => console.log(data));
});
request.on("error", console.error);
request.write(body);
request.end();`;

    case "node-request":
      return `const request = require("request");

request.post({
  url: "${url}",
  headers: { "x-api-key": process.env.${keyName} },
  json: ${body},
}, (error, response, result) => {
  if (error) throw error;
  console.log(result);
});`;

    case "node-unirest":
      return `const unirest = require("unirest");

unirest("POST", "${url}")
  .headers({
    "x-api-key": process.env.${keyName},
    "Content-Type": "application/json",
  })
  .send(${body})
  .end((response) => console.log(response.body));`;

    case "objective-c-nsurlsession":
      return `#import <Foundation/Foundation.h>

// Server-side use only. Never bundle this key in an iOS app.
NSString *apiKey = NSProcessInfo.processInfo.environment[@"${keyName}"];
NSURL *url = [NSURL URLWithString:@"${url}"];
NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:url];
request.HTTPMethod = @"POST";
[request setValue:apiKey forHTTPHeaderField:@"x-api-key"];
[request setValue:@"application/json" forHTTPHeaderField:@"Content-Type"];
request.HTTPBody = [@"${compactBody.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}" dataUsingEncoding:NSUTF8StringEncoding];

[[NSURLSession.sharedSession dataTaskWithRequest:request
    completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {
      if (data) NSLog(@"%@", [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding]);
    }] resume];`;

    case "ocaml-cohttp":
      return `open Lwt.Infix

let uri = Uri.of_string "${url}"
let body = ${JSON.stringify(compactBody)}
let headers =
  Cohttp.Header.init_with "x-api-key" (Sys.getenv "${keyName}")
  |> fun h -> Cohttp.Header.add h "content-type" "application/json"

let () =
  Lwt_main.run (
    Cohttp_lwt_unix.Client.post ~headers
      ~body:(Cohttp_lwt.Body.of_string body) uri
    >>= fun (_response, response_body) ->
    Cohttp_lwt.Body.to_string response_body >|= print_endline
  )`;

    case "php-curl":
      return `<?php
$ch = curl_init("${url}");
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_HTTPHEADER => [
        "x-api-key: " . getenv("${keyName}"),
        "Content-Type: application/json",
    ],
    CURLOPT_POSTFIELDS => '${compactBody}',
]);
$response = curl_exec($ch);
curl_close($ch);
echo $response;`;

    case "php-guzzle":
      return `<?php
require "vendor/autoload.php";

$client = new GuzzleHttp\\Client();
$response = $client->post("${url}", [
    "headers" => ["x-api-key" => getenv("${keyName}")],
    "json" => json_decode('${compactBody}', true),
]);
echo $response->getBody();`;

    case "php-http-request2":
      return `<?php
require_once "HTTP/Request2.php";

$request = new HTTP_Request2("${url}", HTTP_Request2::METHOD_POST);
$request->setHeader("x-api-key", getenv("${keyName}"));
$request->setHeader("Content-Type", "application/json");
$request->setBody('${compactBody}');
$response = $request->send();
echo $response->getBody();`;

    case "php-pecl-http":
      return `<?php
$request = new HttpRequest("${url}", HttpRequest::METH_POST);
$request->setHeaders([
    "x-api-key" => getenv("${keyName}"),
    "Content-Type" => "application/json",
]);
$request->setBody('${compactBody}');
$request->send();
echo $request->getResponseBody();`;

    case "powershell-restmethod":
      return `$headers = @{
  "x-api-key" = $env:${keyName}
}
$body = @'
${body}
'@

Invoke-RestMethod -Method Post \`
  -Uri "${url}" \`
  -Headers $headers \`
  -ContentType "application/json" \`
  -Body $body`;

    case "python-http-client":
      return `import http.client
import os

connection = http.client.HTTPSConnection("${host}")
headers = {
    "x-api-key": os.environ["${keyName}"],
    "Content-Type": "application/json",
}
connection.request("POST", "${path}", ${quotedBody}, headers)
response = connection.getresponse()
print(response.status, response.read().decode())
connection.close()`;

    case "python-requests":
      return `import os
import requests

response = requests.post(
    "${url}",
    headers={"x-api-key": os.environ["${keyName}"]},
    json=${body},
)
response.raise_for_status()
print(response.json())`;

    case "r-httr":
      return `library(httr)
library(jsonlite)

response <- POST(
  "${url}",
  add_headers("x-api-key" = Sys.getenv("${keyName}")),
  content_type_json(),
  body = fromJSON('${compactBody}', simplifyVector = FALSE),
  encode = "json"
)
content(response, as = "text")`;

    case "r-rcurl":
      return `library(RCurl)

headers <- c(
  "x-api-key" = Sys.getenv("${keyName}"),
  "Content-Type" = "application/json"
)
response <- getURL(
  "${url}",
  httpheader = headers,
  postfields = '${compactBody}',
  customrequest = "POST"
)
cat(response)`;

    case "ruby-net-http":
      return `require "net/http"
require "uri"

uri = URI("${url}")
request = Net::HTTP::Post.new(uri)
request["x-api-key"] = ENV.fetch("${keyName}")
request["Content-Type"] = "application/json"
request.body = ${quotedBody}
response = Net::HTTP.start(uri.hostname, uri.port, use_ssl: true) do |http|
  http.request(request)
end
puts response.body`;

    case "shell-httpie":
      return `http POST "${url}" \\
  "x-api-key:$${keyName}" \\
  Content-Type:application/json \\
  ${httpieFields}`;

    case "shell-wget":
      return `wget --method=POST "${url}" \\
  --header="x-api-key: $${keyName}" \\
  --header="Content-Type: application/json" \\
  --body-data='${compactBody}' \\
  --output-document=-`;

    case "swift-urlsession":
      return `// Server-side use only. Never bundle this key in an iOS app.
import Foundation

let apiKey = ProcessInfo.processInfo.environment["${keyName}"]!
let url = URL(string: "${url}")!
var request = URLRequest(url: url)
request.httpMethod = "POST"
request.setValue(apiKey, forHTTPHeaderField: "x-api-key")
request.setValue("application/json", forHTTPHeaderField: "Content-Type")
request.httpBody = ${quotedBody}.data(using: .utf8)

let (data, _) = try await URLSession.shared.data(for: request)
print(String(data: data, encoding: .utf8) ?? "")`;
  }
}

export function buildDocsCodeSamples(
  flow: DocsCodeFlow,
  apiBase: string,
  overrides: Partial<Record<DocsCodeLanguage, string>> = {},
): Record<DocsCodeLanguage, string> {
  return Object.fromEntries(
    DOCS_CODE_LANGUAGES.map(({ value }) => [
      value,
      overrides[value] ?? buildDocsCodeSample(value, flow, apiBase),
    ]),
  ) as Record<DocsCodeLanguage, string>;
}
