import{p as O,r as N,j as e,Z,b0 as ee,h as R,Y as F,b1 as te,w as Q,T as se,av as ae,X as ne,B as I,C as _,aH as re,V as oe}from"./index-97PCqU1M.js";import{C as ie}from"./copy-BFQVMQ1c.js";import{K as le}from"./key-4oOif3fN.js";import{A as ce,a as de}from"./arrow-up-from-line-nYi1qaJ5.js";import{I as H}from"./info-CXrkE1Et.js";import{S as pe}from"./search-BJ_Mdxhe.js";import{S as G}from"./smartphone-Ch4VXhSt.js";import{L as B}from"./link-2-FcMdowxa.js";import{B as ue}from"./bell-bFrcMUvW.js";import{C as me}from"./clock-C6heXmZC.js";import{G as xe}from"./globe-BtYRZBhe.js";const he=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["circle",{cx:"12",cy:"12",r:"1",key:"41hilf"}]],ye=O("circle-dot",he);const fe=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3",key:"1u773s"}],["path",{d:"M12 17h.01",key:"p32p05"}]],je=O("circle-question-mark",fe);const be=[["path",{d:"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z",key:"1kt360"}]],ge=O("folder",be);const ve=[["path",{d:"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",key:"oel41y"}]],Ne=O("shield",ve);const Te=[["path",{d:"M12 19h8",key:"baeox8"}],["path",{d:"m4 17 6-6-6-6",key:"1yngyt"}]],Ae=O("terminal",Te);const Pe=[["path",{d:"m16 16-3 3 3 3",key:"117b85"}],["path",{d:"M3 12h14.5a1 1 0 0 1 0 7H13",key:"18xa6z"}],["path",{d:"M3 19h6",key:"1ygdsz"}],["path",{d:"M3 5h18",key:"1u36vt"}]],we=O("text-wrap",Pe);const Se=[["path",{d:"M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z",key:"1xq2db"}]],Ee=O("zap",Se),M=[{value:"csharp-httpclient",label:"C# - HttpClient",syntax:"csharp"},{value:"csharp-restsharp",label:"C# - RestSharp",syntax:"csharp"},{value:"curl-curl",label:"cURL - cURL",syntax:"bash"},{value:"dart-http",label:"Dart - http",syntax:"dart"},{value:"go-native",label:"Go - Native",syntax:"go"},{value:"http-http",label:"HTTP - HTTP",syntax:"http"},{value:"java-okhttp",label:"Java - OkHttp",syntax:"java"},{value:"java-unirest",label:"Java - Unirest",syntax:"java"},{value:"javascript-fetch",label:"JavaScript - Fetch",syntax:"javascript"},{value:"javascript-jquery",label:"JavaScript - jQuery",syntax:"javascript"},{value:"javascript-xhr",label:"JavaScript - XHR",syntax:"javascript"},{value:"c-libcurl",label:"C - libcurl",syntax:"c"},{value:"node-axios",label:"NodeJs - Axios",syntax:"javascript"},{value:"node-native",label:"NodeJs - Native",syntax:"javascript"},{value:"node-request",label:"NodeJs - Request",syntax:"javascript"},{value:"node-unirest",label:"NodeJs - Unirest",syntax:"javascript"},{value:"objective-c-nsurlsession",label:"Objective-C - NSURLSession",syntax:"objective-c"},{value:"ocaml-cohttp",label:"OCaml - Cohttp",syntax:"ocaml"},{value:"php-curl",label:"PHP - cURL",syntax:"php"},{value:"php-guzzle",label:"PHP - Guzzle",syntax:"php"},{value:"php-http-request2",label:"PHP - HTTP_Request2",syntax:"php"},{value:"php-pecl-http",label:"PHP - pecl_http",syntax:"php"},{value:"powershell-restmethod",label:"PowerShell - RestMethod",syntax:"powershell"},{value:"python-http-client",label:"Python - http.client",syntax:"python"},{value:"python-requests",label:"Python - Requests",syntax:"python"},{value:"r-httr",label:"R - httr",syntax:"r"},{value:"r-rcurl",label:"R - RCurl",syntax:"r"},{value:"ruby-net-http",label:"Ruby - Net::HTTP",syntax:"ruby"},{value:"shell-httpie",label:"Shell - Httpie",syntax:"bash"},{value:"shell-wget",label:"Shell - wget",syntax:"bash"},{value:"swift-urlsession",label:"Swift - URLSession",syntax:"swift"}];function U(a){return M.find(n=>n.value===a)?.syntax??a}const Ce={payin:{endpoint:"payin",keyName:"YOOKPAY_PAYIN_KEY",payload:{user_id:99,country:"CM",operator:"MTN",phone:"237687194830",amount:5e3,name:"Jane Doe",email:"jane@example.com"}},payout:{endpoint:"payout",keyName:"YOOKPAY_PAYOUT_KEY",payload:{user_id:99,country:"CM",operator:"MTN",phone:"237687194830",beneficiaryName:"Jane Doe",amount:5e3,feeBearer:"SENDER",metadata:{orderId:"REMBOURSEMENT-42"}}}};function Oe(a,n,d){const{endpoint:p,keyName:r,payload:c}=Ce[n],h=d.replace(/\/+$/,""),i=`${h}/api/merchant/v1/${p}`,P=`/api/merchant/v1/${p}`,w=/^https?:\/\//i.test(h)?new URL(h).host:"api.yookpay.com",S=JSON.stringify(c,null,2),j=JSON.stringify(c),y=JSON.stringify(j),Y=Object.entries(c).map(([k,A])=>typeof A=="number"||typeof A=="boolean"?`${k}:=${A}`:A&&typeof A=="object"?`${k}:='${JSON.stringify(A)}'`:`${k}='${String(A).replace(/'/g,"\\'")}'`).join(` \\
  `);switch(a){case"csharp-httpclient":return`using System;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;

var client = new HttpClient();
var apiKey = Environment.GetEnvironmentVariable("${r}");
var json = ${y};
using var content = new StringContent(json, Encoding.UTF8, "application/json");
client.DefaultRequestHeaders.Add("x-api-key", apiKey);
var response = await client.PostAsync("${i}", content);
var result = await response.Content.ReadAsStringAsync();
Console.WriteLine(result);`;case"csharp-restsharp":return`using System;
using RestSharp;

var client = new RestClient("${i}");
var request = new RestRequest("", Method.Post);
request.AddHeader("x-api-key", Environment.GetEnvironmentVariable("${r}")!);
request.AddStringBody(${y}, DataFormat.Json);
var response = await client.ExecuteAsync(request);
Console.WriteLine(response.Content);`;case"curl-curl":return`curl --request POST "${i}" \\
  --header "x-api-key: \${${r}}" \\
  --header "Content-Type: application/json" \\
  --data '${j}'`;case"dart-http":return`import 'dart:io';
import 'package:http/http.dart' as http;

final response = await http.post(
  Uri.parse("${i}"),
  headers: {
    "x-api-key": Platform.environment["${r}"]!,
    "Content-Type": "application/json",
  },
  body: ${y},
);
print(response.body);`;case"go-native":return`package main

import (
  "fmt"
  "io"
  "net/http"
  "os"
  "strings"
)

func main() {
  body := strings.NewReader(${y})
  req, _ := http.NewRequest(http.MethodPost, "${i}", body)
  req.Header.Set("x-api-key", os.Getenv("${r}"))
  req.Header.Set("Content-Type", "application/json")
  res, err := http.DefaultClient.Do(req)
  if err != nil { panic(err) }
  defer res.Body.Close()
  result, _ := io.ReadAll(res.Body)
  fmt.Println(string(result))
}`;case"http-http":return`POST ${P} HTTP/1.1
Host: ${w}
x-api-key: <${r}>
Content-Type: application/json

${S}`;case"java-okhttp":return`import java.io.IOException;
import okhttp3.*;

OkHttpClient client = new OkHttpClient();
MediaType mediaType = MediaType.get("application/json");
RequestBody body = RequestBody.create(${y}, mediaType);
Request request = new Request.Builder()
    .url("${i}")
    .post(body)
    .addHeader("x-api-key", System.getenv("${r}"))
    .build();
try (Response response = client.newCall(request).execute()) {
    System.out.println(response.body().string());
}`;case"java-unirest":return`import kong.unirest.HttpResponse;
import kong.unirest.Unirest;

HttpResponse<String> response = Unirest.post("${i}")
    .header("x-api-key", System.getenv("${r}"))
    .header("Content-Type", "application/json")
    .body(${y})
    .asString();
System.out.println(response.getBody());`;case"javascript-fetch":return`// Keep this request in a trusted server-side runtime.
const response = await fetch("${i}", {
  method: "POST",
  headers: {
    "x-api-key": process.env.${r},
    "Content-Type": "application/json",
  },
  body: ${y},
});
const data = await response.json();
console.log(data);`;case"javascript-jquery":return`// Use only in a trusted server-side environment.
// Never expose a merchant API key in a browser bundle.
const apiKey = process.env.${r};

$.ajax({
  url: "${i}",
  method: "POST",
  headers: { "x-api-key": apiKey },
  contentType: "application/json",
  data: ${y},
}).done((data) => console.log(data));`;case"javascript-xhr":return`// Use only in a trusted server-side environment.
// Never expose a merchant API key in a browser bundle.
const xhr = new XMLHttpRequest();
xhr.open("POST", "${i}");
xhr.setRequestHeader("x-api-key", process.env.${r});
xhr.setRequestHeader("Content-Type", "application/json");
xhr.onload = () => console.log(xhr.responseText);
xhr.send(${y});`;case"c-libcurl":return`#include <curl/curl.h>
#include <stdio.h>
#include <stdlib.h>

int main(void) {
  CURL *curl = curl_easy_init();
  struct curl_slist *headers = NULL;
  headers = curl_slist_append(headers, "Content-Type: application/json");
  const char *key = getenv("${r}");
  char auth[256];
  snprintf(auth, sizeof(auth), "x-api-key: %s", key ? key : "");
  headers = curl_slist_append(headers, auth);
  curl_easy_setopt(curl, CURLOPT_URL, "${i}");
  curl_easy_setopt(curl, CURLOPT_POSTFIELDS, "${j}");
  curl_easy_setopt(curl, CURLOPT_HTTPHEADER, headers);
  CURLcode result = curl_easy_perform(curl);
  curl_slist_free_all(headers);
  curl_easy_cleanup(curl);
  return result == CURLE_OK ? 0 : 1;
}`;case"node-axios":return`import axios from "axios";

const { data } = await axios.post(
  "${i}",
  ${y},
  {
    headers: {
      "x-api-key": process.env.${r},
      "Content-Type": "application/json",
    },
  },
);
console.log(data);`;case"node-native":return`const https = require("node:https");

const body = ${y};
const request = https.request("${i}", {
  method: "POST",
  headers: {
    "x-api-key": process.env.${r},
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
request.end();`;case"node-request":return`const request = require("request");

request.post({
  url: "${i}",
  headers: { "x-api-key": process.env.${r} },
  json: ${S},
}, (error, response, result) => {
  if (error) throw error;
  console.log(result);
});`;case"node-unirest":return`const unirest = require("unirest");

unirest("POST", "${i}")
  .headers({
    "x-api-key": process.env.${r},
    "Content-Type": "application/json",
  })
  .send(${S})
  .end((response) => console.log(response.body));`;case"objective-c-nsurlsession":return`#import <Foundation/Foundation.h>

// Server-side use only. Never bundle this key in an iOS app.
NSString *apiKey = NSProcessInfo.processInfo.environment[@"${r}"];
NSURL *url = [NSURL URLWithString:@"${i}"];
NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:url];
request.HTTPMethod = @"POST";
[request setValue:apiKey forHTTPHeaderField:@"x-api-key"];
[request setValue:@"application/json" forHTTPHeaderField:@"Content-Type"];
request.HTTPBody = [@"${j.replace(/\\/g,"\\\\").replace(/"/g,'\\"')}" dataUsingEncoding:NSUTF8StringEncoding];

[[NSURLSession.sharedSession dataTaskWithRequest:request
    completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {
      if (data) NSLog(@"%@", [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding]);
    }] resume];`;case"ocaml-cohttp":return`open Lwt.Infix

let uri = Uri.of_string "${i}"
let body = ${JSON.stringify(j)}
let headers =
  Cohttp.Header.init_with "x-api-key" (Sys.getenv "${r}")
  |> fun h -> Cohttp.Header.add h "content-type" "application/json"

let () =
  Lwt_main.run (
    Cohttp_lwt_unix.Client.post ~headers
      ~body:(Cohttp_lwt.Body.of_string body) uri
    >>= fun (_response, response_body) ->
    Cohttp_lwt.Body.to_string response_body >|= print_endline
  )`;case"php-curl":return`<?php
$ch = curl_init("${i}");
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_HTTPHEADER => [
        "x-api-key: " . getenv("${r}"),
        "Content-Type: application/json",
    ],
    CURLOPT_POSTFIELDS => '${j}',
]);
$response = curl_exec($ch);
curl_close($ch);
echo $response;`;case"php-guzzle":return`<?php
require "vendor/autoload.php";

$client = new GuzzleHttp\\Client();
$response = $client->post("${i}", [
    "headers" => ["x-api-key" => getenv("${r}")],
    "json" => json_decode('${j}', true),
]);
echo $response->getBody();`;case"php-http-request2":return`<?php
require_once "HTTP/Request2.php";

$request = new HTTP_Request2("${i}", HTTP_Request2::METHOD_POST);
$request->setHeader("x-api-key", getenv("${r}"));
$request->setHeader("Content-Type", "application/json");
$request->setBody('${j}');
$response = $request->send();
echo $response->getBody();`;case"php-pecl-http":return`<?php
$request = new HttpRequest("${i}", HttpRequest::METH_POST);
$request->setHeaders([
    "x-api-key" => getenv("${r}"),
    "Content-Type" => "application/json",
]);
$request->setBody('${j}');
$request->send();
echo $request->getResponseBody();`;case"powershell-restmethod":return`$headers = @{
  "x-api-key" = $env:${r}
}
$body = @'
${S}
'@

Invoke-RestMethod -Method Post \`
  -Uri "${i}" \`
  -Headers $headers \`
  -ContentType "application/json" \`
  -Body $body`;case"python-http-client":return`import http.client
import os

connection = http.client.HTTPSConnection("${w}")
headers = {
    "x-api-key": os.environ["${r}"],
    "Content-Type": "application/json",
}
connection.request("POST", "${P}", ${y}, headers)
response = connection.getresponse()
print(response.status, response.read().decode())
connection.close()`;case"python-requests":return`import os
import requests

response = requests.post(
    "${i}",
    headers={"x-api-key": os.environ["${r}"]},
    json=${S},
)
response.raise_for_status()
print(response.json())`;case"r-httr":return`library(httr)
library(jsonlite)

response <- POST(
  "${i}",
  add_headers("x-api-key" = Sys.getenv("${r}")),
  content_type_json(),
  body = fromJSON('${j}', simplifyVector = FALSE),
  encode = "json"
)
content(response, as = "text")`;case"r-rcurl":return`library(RCurl)

headers <- c(
  "x-api-key" = Sys.getenv("${r}"),
  "Content-Type" = "application/json"
)
response <- getURL(
  "${i}",
  httpheader = headers,
  postfields = '${j}',
  customrequest = "POST"
)
cat(response)`;case"ruby-net-http":return`require "net/http"
require "uri"

uri = URI("${i}")
request = Net::HTTP::Post.new(uri)
request["x-api-key"] = ENV.fetch("${r}")
request["Content-Type"] = "application/json"
request.body = ${y}
response = Net::HTTP.start(uri.hostname, uri.port, use_ssl: true) do |http|
  http.request(request)
end
puts response.body`;case"shell-httpie":return`http POST "${i}" \\
  "x-api-key:$${r}" \\
  Content-Type:application/json \\
  ${Y}`;case"shell-wget":return`wget --method=POST "${i}" \\
  --header="x-api-key: $${r}" \\
  --header="Content-Type: application/json" \\
  --body-data='${j}' \\
  --output-document=-`;case"swift-urlsession":return`// Server-side use only. Never bundle this key in an iOS app.
import Foundation

let apiKey = ProcessInfo.processInfo.environment["${r}"]!
let url = URL(string: "${i}")!
var request = URLRequest(url: url)
request.httpMethod = "POST"
request.setValue(apiKey, forHTTPHeaderField: "x-api-key")
request.setValue("application/json", forHTTPHeaderField: "Content-Type")
request.httpBody = ${y}.data(using: .utf8)

let (data, _) = try await URLSession.shared.data(for: request)
print(String(data: data, encoding: .utf8) ?? "")`}}function K(a,n,d={}){return Object.fromEntries(M.map(({value:p})=>[p,d[p]??Oe(p,a,n)]))}const X=/("""[\s\S]*?"""|'''[\s\S]*?'''|\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|[A-Za-z_$][\w$]*)/g,Re=new Set(["await","async","as","break","case","catch","class","const","continue","def","defer","else","enum","export","extends","false","for","func","function","if","import","in","let","match","new","nil","null","of","package","private","public","raise","return","self","static","struct","switch","this","throw","true","try","using","var","void","while"]);function ke(a,n,d){return/^\/\*|^\/\//.test(a)||a.startsWith("#")&&!/^#(?:include|define|import)\b/.test(a)?"docs-code-comment":/^#(?:include|define|import)\b/.test(a)?"docs-code-keyword":/^(?:"|'|`)/.test(a)?n==="json"&&/^\s*:/.test(d)?"docs-code-property":"docs-code-string":/^\d/.test(a)?"docs-code-number":Re.has(a)?"docs-code-keyword":/^[A-Z_][A-Z0-9_]*$/.test(a)?"docs-code-constant":/^[A-Za-z_$][\w$]*$/.test(a)&&/^\s*\(/.test(d)?"docs-code-function":""}function De({code:a,language:n}){const d=[];let p=0,r=0;X.lastIndex=0;let c;for(;(c=X.exec(a))!==null;){c.index>p&&d.push(a.slice(p,c.index));const h=c[0],i=ke(h,n,a.slice(c.index+h.length));d.push(i?e.jsx("span",{className:i,children:h},r):h),r+=1,p=c.index+h.length}return p<a.length&&d.push(a.slice(p)),e.jsx("code",{children:d})}function o({code:a,lang:n="bash",title:d}){const[p,r]=N.useState(!1),[c,h]=N.useState(!1),i=U(n);async function P(){await navigator.clipboard.writeText(a),r(!0),window.setTimeout(()=>r(!1),1800)}return e.jsxs("div",{className:"api-docs-code","aria-label":d||`${i} code example`,children:[e.jsxs("div",{className:"docs-code-toolbar",children:[e.jsx("span",{className:"docs-code-language",children:i}),e.jsxs("div",{className:"docs-code-controls",children:[e.jsx("button",{type:"button",className:"docs-code-control",onClick:()=>h(w=>!w),"aria-label":c?"Disable line wrapping":"Enable line wrapping","aria-pressed":c,title:c?"Disable line wrapping":"Enable line wrapping",children:e.jsx(we,{className:"docs-code-control-icon","aria-hidden":"true"})}),e.jsx("button",{type:"button",className:`docs-code-control ${p?"is-copied":""}`,onClick:()=>{P()},"aria-label":p?"Code copied":"Copy code",title:p?"Code copied":"Copy code",children:p?e.jsx(Z,{className:"docs-code-control-icon","aria-hidden":"true"}):e.jsx(ie,{className:"docs-code-control-icon","aria-hidden":"true"})})]})]}),e.jsx("pre",{className:`docs-code-pre ${c?"is-wrapped":""}`,children:e.jsx(De,{code:a,language:i})})]})}function s({children:a}){return e.jsx("code",{className:"docs-inline-code",children:a})}function f({children:a}){return e.jsx("aside",{className:"docs-callout",children:a})}function T({method:a,path:n,title:d,color:p}){return e.jsxs("div",{className:"docs-endpoint-header",children:[e.jsxs("div",{className:"docs-endpoint-route",children:[e.jsx("span",{className:`docs-http-method docs-http-method-${a.toLowerCase()}`,children:a}),e.jsxs("code",{children:["/api/merchant/v1/",n]})]}),e.jsx("p",{children:d})]})}function E({request:a,response:n}){return e.jsxs("div",{className:"grid grid-cols-1 lg:grid-cols-2 gap-4",children:[e.jsxs("div",{className:"space-y-2",children:[e.jsx("p",{className:"text-xs font-semibold text-white/30 uppercase tracking-widest",children:"Corps de la requête"}),a]}),e.jsxs("div",{className:"space-y-2",children:[e.jsx("p",{className:"text-xs font-semibold text-white/30 uppercase tracking-widest",children:"Réponse : 201 Created"}),n]})]})}function D({rows:a}){return e.jsx("div",{className:"docs-table-wrap",children:e.jsxs("table",{className:"docs-table docs-params-table",children:[e.jsx("thead",{children:e.jsx("tr",{children:["Champ","Type","Requis","Description / Valeurs acceptées"].map(n=>e.jsx("th",{children:n},n))})}),e.jsx("tbody",{children:a.map(n=>e.jsxs("tr",{children:[e.jsx("td",{children:e.jsx(s,{children:n.name})}),e.jsx("td",{className:"docs-table-type",children:n.type}),e.jsx("td",{children:n.req?"Oui":"Non"}),e.jsxs("td",{children:[n.desc,n.ex&&e.jsxs(e.Fragment,{children:[" Exemple : ",e.jsx("code",{className:"docs-inline-code",children:n.ex})]})]})]},n.name))})]})})}function C({rows:a}){return e.jsx("div",{className:"docs-table-wrap",children:e.jsxs("table",{className:"docs-table docs-response-table",children:[e.jsx("thead",{children:e.jsx("tr",{children:["Champ retourné","Type","Description"].map(n=>e.jsx("th",{children:n},n))})}),e.jsx("tbody",{children:a.map(n=>e.jsxs("tr",{children:[e.jsx("td",{children:e.jsx(s,{children:n.name})}),e.jsx("td",{className:"docs-table-type",children:n.type}),e.jsx("td",{children:n.desc})]},n.name))})]})})}function x({id:a,children:n}){return e.jsx("section",{id:a,className:"scroll-mt-24 space-y-6",children:n})}function g({icon:a,label:n,color:d="text-white"}){return e.jsx("h2",{className:"docs-section-heading",children:n})}function u({id:a,label:n}){return e.jsx("h3",{id:a,className:"text-base font-bold text-white/80 mt-10 mb-3 scroll-mt-24 border-b border-white/5 pb-2",children:n})}const Ie=[{id:"start",label:"Démarrage",links:[{href:"#quickstart",label:"Démarrage rapide"},{href:"#auth",label:"Authentification"},{href:"#format",label:"Format & règles"}]},{id:"payin-group",label:"PayIn · dépôts",links:[{href:"#payin",label:"/payin",method:"POST"},{href:"#payin-params",label:"Paramètres"},{href:"#payin-response",label:"Réponse"},{href:"#payin-code",label:"Exemples de code"},{href:"#flows",label:"Flows de paiement"},{href:"#flows-standard",label:"USSD Standard"},{href:"#flows-otp",label:"OTP / USSD"},{href:"#flows-wave",label:"Wave"}]},{id:"payout-group",label:"Payout · retraits",links:[{href:"#payout",label:"/payout",method:"POST"},{href:"#payout-fearbearer",label:"feeBearer"},{href:"#payout-params",label:"Paramètres"},{href:"#payout-response",label:"Réponse"},{href:"#payout-code",label:"Exemples de code"}]},{id:"crypto-group",label:"Crypto · USDT",links:[{href:"#crypto-networks",label:"Réseaux et minimums",method:"GET"},{href:"#crypto-deposit",label:"Dépôt USDT",method:"POST"},{href:"#crypto-withdraw",label:"Retrait USDT",method:"POST"}]},{id:"transactions-group",label:"Transactions",links:[{href:"#tx-get",label:"/transaction/{ref}",method:"GET"},{href:"#tx-get-id",label:"/transaction/id/{id}",method:"GET"},{href:"#tx-get-resp",label:"Réponse"},{href:"#tx-get-code",label:"Exemples de code"},{href:"#notifications",label:"Callbacks marchands"},{href:"#notif-webhook-payload",label:"Payload webhook"},{href:"#notif-signature",label:"Signature HMAC"},{href:"#notif-idempotency",label:"Éviter les doublons"},{href:"#notif-how",label:"Surveiller les transactions"},{href:"#statuses",label:"Statuts"}]},{id:"links-group",label:"Liens de paiement",links:[{href:"#payment-links",label:"Présentation"},{href:"#pl-create",label:"Créer un lien"},{href:"#pl-pay",label:"Endpoint public",method:"POST"},{href:"#pl-poll",label:"Polling statut",method:"GET"}]},{id:"reference-group",label:"Référence",links:[{href:"#errors",label:"Codes d'erreur"},{href:"#amounts-fees",label:"Montants, frais et taxes"},{href:"#catalog",label:"Pays, opérateurs et frais"},{href:"#countries",label:"Pays & opérateurs"},{href:"#security",label:"Sécurité"},{href:"#faq",label:"FAQ"}]}];function W({onNavigate:a,mobile:n=!1}){const[d,p]=N.useState({});return e.jsxs("nav",{"aria-label":"Navigation des sections de documentation",className:`docs-sidebar ${n?"docs-sidebar-mobile":""}`,children:[e.jsxs("div",{className:"docs-sidebar-heading",children:[e.jsx("span",{children:"Documentation API"}),e.jsx("span",{className:"docs-version",children:"v1"})]}),e.jsx("a",{href:"#intro",onClick:a,className:"docs-tree-intro",children:"Introduction"}),e.jsx("div",{className:"docs-tree",children:Ie.map(r=>e.jsxs("div",{className:"docs-tree-group",children:[e.jsxs("button",{type:"button",className:"docs-tree-group-button","aria-expanded":!!d[r.id],"aria-controls":`docs-tree-${r.id}`,onClick:()=>p(c=>({...c,[r.id]:!c[r.id]})),children:[e.jsx(Q,{className:`docs-chevron ${d[r.id]?"is-open":""}`,"aria-hidden":"true"}),e.jsx(ge,{className:"docs-folder","aria-hidden":"true"}),e.jsx("span",{children:r.label})]}),e.jsx("div",{id:`docs-tree-${r.id}`,className:"docs-tree-children",hidden:!d[r.id],children:r.links.map(c=>e.jsxs("a",{href:c.href,onClick:a,className:"docs-tree-link",children:[c.method?e.jsx("span",{className:`docs-method docs-method-${c.method.toLowerCase()}`,children:c.method}):e.jsx("span",{className:"docs-method-spacer","aria-hidden":"true"}),e.jsx("span",{children:c.label})]},c.href))})]},r.id))})]})}function q({label:a,icon:n,color:d}){return e.jsx("div",{className:"docs-divider",children:a})}const m=ae,V=`{
  "user_id":         578965468,                       // ID de votre compte marchand YookPay
  "country":         "CM",
  "operator":        "MTN",
  "phone":           "237687194830",
  "amount":          5000,
  "reference":       "CMD-42",                        // obligatoire (référence de votre site)
  "notificationUrl": "https://merchant.example/webhooks/yookpay", // obligatoire si non configurée dans vos paramètres
  "name":            "Jane Doe",                      // si demandé par l’API
  "email":           "jane@example.com",              // optionnel
  "metadata":        { "orderId": "CMD-42" }          // optionnel
}`,_e=`// HTTP 201 Created (202 Accepted si traitement en attente).
// Frais illustratifs; consultez /catalog pour les valeurs de votre compte.
{
  "success":           true,
  "reference":         "YPY-M9X1A2-K7TQ",  // ← à stocker
  "status":            "PENDING",
  "flow":              "STANDARD",           // parcours indiqué dans la réponse
  "amount":            5000,
  "netAmount":         4925,
  "feeAmount":         75,
  "feeRate":           0.015,
  "currency":          "XAF",
  "transactionId":     412
}`,qe=`{
  "user_id":         578965468,                      // ID de votre compte marchand YookPay
  "country":         "CM",
  "operator":        "MTN",
  "phone":           "237687194830",
  "beneficiaryName": "Jane Doe",                     // si demandé par l’API
  "amount":          5000,
  "feeBearer":       "SENDER",                       // "SENDER" (défaut) | "RECIPIENT"
  "reference":       "REMBOURSEMENT-42",             // obligatoire (référence de votre site)
  "notificationUrl": "https://merchant.example/webhooks/yookpay", // obligatoire si non configurée dans vos paramètres
  "metadata":        { "orderId": "REMBOURSEMENT-42" } // optionnel
}`,Le=`// HTTP 201 Created (202 Accepted si traitement en attente).
// feeBearer = SENDER. Montants de frais illustratifs.
{
  "success":           true,
  "reference":         "YPY-M9X1A2-K8PL",
  "status":            "PENDING",
  "amount":            5075,   // débité wallet (amount + feeAmount)
  "phoneReceives":     5000,   // reçu sur le téléphone
  "feeAmount":         75,
  "feeRate":           0.015,
  "currency":          "XAF",
  "transactionId":     413
}`,Ye=`// HTTP 200 OK
{
  "success":           true,
  "id":                412,
  "reference":         "YPY-M9X1A2-K7TQ",
  "status":            "SUCCESS",           // PENDING | SUCCESS | FAILED | EXPIRED
  "type":              "DEPOSIT",           // DEPOSIT | WITHDRAWAL
  "amount":            5000,
  "netAmount":         4925,
  "feeAmount":         75,
  "feeRate":           0.015,
  "currency":          "XAF",
  "country":           "CM",
  "operator":          "MTN",
  "phone":             "237687194830",
  "metadata":          { "orderId": "CMD-42" },
  "createdAt":         "2024-05-16T10:23:00.000Z",
  "updatedAt":         "2024-05-16T10:23:47.000Z"
}`,Ue=`// HTTP 404 : référence inconnue ou appartenant à un autre compte
{
  "error":   "NotFound",
  "message": "Transaction YPY-XXXXXX-XXXX introuvable ou n'appartient pas à ce compte."
}`,Me=`POST /api/merchant/v1/payin HTTP/1.1
Host: api.yookpay.com
x-api-key: YKP_IN_votre_cle
Content-Type: application/json
Accept: application/json`,ze=`POST /api/merchant/v1/payout HTTP/1.1
Host: api.yookpay.com
x-api-key: YKP_OUT_votre_cle
Content-Type: application/json
Accept: application/json`,$e=`// Exemple de structure. Les routes et frais retournés dépendent de votre compte.
{
  "success": true,
  "countries": {
    "CM": {
      "currency": "XAF",
      "operators": {
        "MTN": {
          "payin": {
            "feeRate": 0.04,
            "minFee": 1,
            "maxFee": null,
            "otp": {
              "required": false,
              "mode": null,
              "ussdCode": "*126#"
            }
          },
          "payout": {
            "feeRate": 0.04,
            "minFee": 1,
            "maxFee": null
          }
        }
      }
    },
    "CI": {
      "currency": "XOF",
      "operators": {
        "ORANGE": {
          "payin": {
            "feeRate": 0.04,
            "minFee": 1,
            "maxFee": null,
            "otp": {
              "required": true,
              "mode": "MANUAL",
              "ussdCode": "#144*82#"
            }
          }
        }
      }
    },
    "BF": {
      "currency": "XOF",
      "operators": {
        "WLIGDICASH": {
          "payin": {
            "feeRate": 0.04,
            "minFee": 1,
            "maxFee": null,
            "otp": {
              "required": true,
              "mode": "API",
              "ussdCode": null
            }
          }
        }
      }
    }
  }
}`,Fe=`{
  "success": true,
  "currency": "USDT",
  "minAmount": 1,
  "minWithdrawalAmount": 1,
  "networks": [
    { "assetCode": "USDT.TRC20", "label": "TRC-20 (Tron)" },
    { "assetCode": "USDT.BEP20", "label": "BEP-20 (BNB Smart Chain)" },
    { "assetCode": "USDT.ERC20", "label": "ERC-20 (Ethereum)" },
    { "assetCode": "USDT.POLYGON", "label": "Polygon" },
    { "assetCode": "USDT.SOL", "label": "Solana" },
    { "assetCode": "USDT.TON", "label": "TON" }
  ]
}`,He=`{
  "user_id": "578965468",
  "amountUsdt": "25.00",
  "networkCode": "USDT.TRC20",
  "reference": "CRYPTO-ORDER-42",
  "name": "Jane Doe",
  "email": "jane@example.com",
  "notificationUrl": "https://merchant.example/webhooks/yookpay",
  "metadata": { "orderId": "CRYPTO-ORDER-42" }
}`,Ge=`// HTTP 201 Created : exemple illustratif.
{
  "success": true,
  "reference": "YPY-M9X1A2-K7TQ",
  "externalReference": "CRYPTO-ORDER-42",
  "status": "PENDING",
  "amount": 25,
  "netAmount": 24.5,
  "feeAmount": 0.5,
  "feeRate": 0.02,
  "currency": "USDT",
  "transactionId": 412,
  "payAddress": "TExampleCryptoDepositAddress111111",
  "payMemo": null,
  "paymentIntentId": "intent_example",
  "payAmount": "25.00",
  "payCurrency": "USDT",
  "network": "TRC-20 (Tron)",
  "networkCode": "USDT.TRC20",
  "expiresAt": null,
  "paymentLink": null
}`,Be=`{
  "user_id": "578965468",
  "amountUsdt": "10.00",
  "address": "TExampleCryptoDestinationAddress11111",
  "networkCode": "USDT.TRC20",
  "reference": "CRYPTO-PAYOUT-42",
  "notificationUrl": "https://merchant.example/webhooks/yookpay",
  "metadata": { "orderId": "CRYPTO-PAYOUT-42" }
}`,Ke=`// HTTP 201 Created : exemple illustratif.
{
  "success": true,
  "reference": "YPY-M9X1A2-K8PL",
  "externalReference": "CRYPTO-PAYOUT-42",
  "status": "PENDING",
  "amount": 10,
  "netAmount": 9.8,
  "feeAmount": 0.2,
  "feeRate": 0.02,
  "currency": "USDT",
  "transactionId": 413,
  "address": "TExampleCryptoDestinationAddress11111",
  "network": "TRC20",
  "networkLabel": "TRC-20 (Tron)",
  "networkCode": "USDT.TRC20",
  "pending": true
}`,Xe=`// HTTP 202 Accepted
{
  "success": true,
  "sent": true,
  "message": "Le code de validation a été envoyé au numéro fourni."
}`,We=`// HTTP 400 Bad Request : code demandé avant l’encaissement
{
  "error": "OtpRequired",
  "message": "Un code de validation est requis. Consultez le catalogue marchand pour les instructions correspondant à ce pays et cet opérateur.",
  "otp": {
    "required": true,
    "mode": "MANUAL",
    "ussdCode": "#144*82#"
  }
}`,Ve=`import axios from "axios";

const { data } = await axios.post(
  "${m}/api/merchant/v1/otp",
  {
    country: "BF",
    operator: "WLIGDICASH",
    phone: "22670123456",
    amount: 5000,
  },
  {
    headers: {
      "x-api-key": process.env.YOOKPAY_PAYIN_KEY,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
  },
);

console.log(data.sent);`,Je=`POST /api/merchant/v1/otp HTTP/1.1
Host: api.yookpay.com
x-api-key: YKP_IN_votre_cle
Content-Type: application/json
Accept: application/json

{
  "country": "BF",
  "operator": "WLIGDICASH",
  "phone": "22670123456",
  "amount": 5000
}`,Qe=`import axios from "axios";

const { data } = await axios.get(
  "${m}/api/merchant/v1/catalog",
  {
    headers: {
      "x-api-key": process.env.YOOKPAY_PAYIN_KEY,
      "Accept": "application/json",
    },
  },
);

console.log(data.countries);`,Ze=`import axios from "axios";

const transactionId = 412;
const { data } = await axios.get(
  \`${m}/api/merchant/v1/transaction/id/\${transactionId}\`,
  {
    headers: {
      "x-api-key": process.env.YOOKPAY_PAYIN_KEY,
      "Accept": "application/json",
    },
  },
);

console.log(data.status, data.reference);`,et=`import axios from "axios";

const reference = "YPY-M9X1A2-K7TQ";
const { data } = await axios.get(
  \`${m}/api/merchant/v1/transaction/\${reference}\`,
  {
    headers: {
      "x-api-key": process.env.YOOKPAY_PAYIN_KEY,
      "Accept": "application/json",
    },
  },
);

console.log(data.status, data.reference);`,tt=`// Toutes les erreurs ont ce format
{
  "error":   "InsufficientFunds",       // code machine
  "message": "Solde insuffisant (...)"  // message lisible
}`,st=`curl -X POST ${m}/api/merchant/v1/payin \\
  -H "x-api-key: YKP_IN_votre_cle" \\
  -H "Content-Type: application/json" \\
  -d '{
    "user_id": 578965468,
    "country": "CM", "operator": "MTN",
    "phone": "237687194830", "amount": 5000,
    "name": "Jane Doe", "email": "jane@example.com"
  }'`,at=`// npm install node-fetch  (ou fetch natif Node 18+)
const res = await fetch("${m}/api/merchant/v1/payin", {
  method: "POST",
  headers: {
    "x-api-key":    process.env.YOOKPAY_PAYIN_KEY,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    user_id: 578965468, // ID de votre compte marchand YookPay
    country: "CM", operator: "MTN",
    phone: "237687194830", amount: 5000,
    name: "Jane Doe", email: "jane@example.com",
    metadata: { orderId: "CMD-42" },
  }),
});

if (!res.ok) {
  const { error, message } = await res.json();
  throw new Error(\`[\${error}] \${message}\`);
}

const { reference, status, netAmount } = await res.json();
// ⚠ Stockez "reference" en base de données immédiatement
console.log(reference, status, netAmount);`,nt=`import os, requests

r = requests.post(
    "${m}/api/merchant/v1/payin",
    headers={
        "x-api-key":    os.environ["YOOKPAY_PAYIN_KEY"],
        "Content-Type": "application/json",
    },
    json={
        "user_id": 578965468,
        "country": "CM", "operator": "MTN",
        "phone": "237687194830", "amount": 5000,
        "name": "Jane Doe", "email": "jane@example.com",
    },
)
r.raise_for_status()
data = r.json()
print(data["reference"], data["status"], data["netAmount"])`,rt=`<?php
$ch = curl_init("${m}/api/merchant/v1/payin");
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_HTTPHEADER     => [
        "x-api-key: " . getenv("YOOKPAY_PAYIN_KEY"),
        "Content-Type: application/json",
    ],
    CURLOPT_POSTFIELDS => json_encode([
        "user_id" => 578965468,
        "country" => "CM", "operator" => "MTN",
        "phone"   => "237687194830", "amount" => 5000,
        "name"    => "Jane Doe", "email" => "jane@example.com",
    ]),
]);
$body = json_decode(curl_exec($ch), true);
curl_close($ch);
echo $body["reference"] . " : " . $body["status"];`,ot=`// Exemple USSD : affichez le ussdCode du catalogue au client.
// Le client compose ce code, puis vous transmet le code de validation.
{
  "user_id":  578965468,
  "country":  "CI",
  "operator": "ORANGE",
  "phone":    "2250701234568",
  "amount":   5000,
  "omOtp":    "123456",
  "metadata": { "orderId": "CMD-42" }
}`,it=`// Wave (Côte d'Ivoire ou Sénégal)
// Sans omOtp, l'API retourne un smsLink à ouvrir dans l'app Wave.
{
  "user_id":  578965468,
  "country":  "CI",
  "operator": "WAVE",
  "phone":    "2250701234567",
  "amount":   5000,
  "metadata": { "orderId": "CMD-42" }
}`,lt=`// HTTP 201 Created : la réponse contient flow et smsLink.
{
  "success":           true,
  "reference":         "YPY-W4A2B1-K9PQ",
  "status":            "PENDING",
  "flow":              "WAVE",
  "smsLink":           "https://wave.com/pay/xxxxxxxxxxxxxxxx",
  "amount":            5000,
  "netAmount":         4925,
  "feeAmount":         75,
  "currency":          "XOF",
  "transactionId":     415
}`,ct=`// HTTP 201 Created : exemple de validation sur le téléphone.
{
  "success":           true,
  "reference":         "YPY-M9X1A2-K7TQ",
  "status":            "PENDING",
  "flow":              "STANDARD",
  "amount":            5000,
  "netAmount":         4925,
  "feeAmount":         75,
  "currency":          "XAF",
  "transactionId":     412
}`,dt=`import axios from "axios";

// Le client saisit le code reçu après avoir suivi les instructions de la route.
const userOtp = "123456";
const { data } = await axios.post(
  "${m}/api/merchant/v1/payin",
  {
    user_id: 578965468,
    country: "CI",
    operator: "ORANGE",
    phone: "2250701234568",
    amount: 5000,
    omOtp: userOtp,
    metadata: { orderId: "CMD-42" },
  },
  {
    headers: {
      "x-api-key": process.env.YOOKPAY_PAYIN_KEY,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
  },
);
console.log(data.reference, data.status);`,pt=`import axios from "axios";

const { data } = await axios.post(
  "${m}/api/merchant/v1/payin",
  {
    user_id: 578965468,
    country: "CI",
    operator: "WAVE",
    phone: "2250701234567",
    amount: 5000,
  },
  {
    headers: {
      "x-api-key": process.env.YOOKPAY_PAYIN_KEY,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
  },
);

if (data.flow === "WAVE" && data.smsLink) {
  // Retournez ce lien à votre interface client pour ouvrir le paiement.
  console.log("Lien de paiement :", data.smsLink);
}
console.log(data.reference, data.status);`,ut=`// Même événement pour les notifications de dépôt (PayIn)
{
  "event": "transaction.status_update",
  "sentAt": "2026-12-08T10:23:47.000Z",
  "data": {
    "reference": "YPY-M9X1A2-K7TQ",
    "status": "SUCCESS",
    "type": "DEPOSIT",
    "amount": "5000",
    "netAmount": "4925",
    "fee": "75",
    "currency": "XAF",
    "country": "CM",
    "operator": "MTN",
    "phone": "237687194830",
    "createdAt": "2026-12-08T10:22:00.000Z",
    "updatedAt": "2026-12-08T10:23:47.000Z"
  }
}`,mt=`// Même événement pour les notifications de retrait (Payout)
{
  "event": "transaction.status_update",
  "sentAt": "2026-12-08T10:23:47.000Z",
  "data": {
    "reference": "YPY-M9X1A2-K8PL",
    "status": "SUCCESS",
    "type": "WITHDRAWAL",
    "amount": "5075",
    "netAmount": "5000",
    "fee": "75",
    "currency": "XAF",
    "country": "CM",
    "operator": "MTN",
    "phone": "237687194830",
    "createdAt": "2026-12-08T10:22:00.000Z",
    "updatedAt": "2026-12-08T10:23:47.000Z"
  }
}`,xt=`POST /webhooks/yookpay HTTP/1.1
Content-Type: application/json
X-YookPay-Event: transaction.status_update
X-YookPay-Signature: sha256=<hexadecimal HMAC-SHA256>

{...corps JSON exact...}`,ht=`import express from "express";
import { createHmac, timingSafeEqual } from "node:crypto";

const app = express();

// Monter cette route avant express.json() pour garder les octets du corps original.
app.post(
  "/webhooks/yookpay",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const rawBody = req.body;
    const received = req.get("X-YookPay-Signature") ?? "";
    const secret = process.env.YOOKPAY_WEBHOOK_SECRET;
    if (!secret) return res.sendStatus(500);
    const expected =
      "sha256=" +
      createHmac("sha256", secret)
        .update(rawBody)
        .digest("hex");

    const receivedBytes = Buffer.from(received, "utf8");
    const expectedBytes = Buffer.from(expected, "utf8");
    if (
      receivedBytes.length !== expectedBytes.length ||
      !timingSafeEqual(receivedBytes, expectedBytes)
    ) {
      return res.sendStatus(401);
    }

    const event = JSON.parse(rawBody.toString("utf8"));
    // Vérifiez reference, type, montant et devise. Dans une transaction DB :
    // insérez une clé unique (reference:type:status), puis mettez à jour la commande.
    await saveEventAndUpdateOrderOnce(event);
    return res.sendStatus(204);
  },
);`,yt=`// POST /api/payment-links/public/{token}/pay
// Appelé depuis la page de paiement par le client final
{
  "amount":    5000,
  "country":   "CM",
  "operator":  "MTN",
  "phone":     "237687194830",
  "customerName": "Jane Doe",
  "email":     "jane@example.com",
  "feeBearer": "RECIPIENT"
}

// Si le flux actif demande un code OTP :
{
  "amount":    5000,
  "country":   "CI",
  "operator":  "ORANGE",
  "phone":     "2250701234568",
  "customerName": "Jane Doe",
  "email":     "jane@example.com",
  "omOtp":     "123456",
  "feeBearer": "RECIPIENT"
}`,ft=`// HTTP 201 Created
{
  "transaction": {
    "id":       412,
    "amount":   5000,
    "currency": "XAF",
    "status":   "PENDING"
  },
  "flow":    "STANDARD",   // STANDARD | OTP | WAVE | QMONEY | SOFTPAY
  "smsLink": null,         // URL Wave si flow = "WAVE", sinon null
  "actionLinks": [],       // Liens complémentaires retournés par l’API, si disponibles
  "qrCodeDataUrl": null,   // QR code base64 pour SoftPay, si fourni
  "pending": true,
  "message": "Votre paiement est en cours de traitement."
}`,jt=`// GET /api/payment-links/public/tx/{transactionId}
// En-tête : X-Payment-Link-Token: {paymentLinkToken}
// Appelez toutes les 5 secondes jusqu'à status ≠ PENDING
{
  "status":   "SUCCESS",   // PENDING | SUCCESS | FAILED | EXPIRED
  "amount":   5000,
  "currency": "XAF",
  "failureReason": null
}`,bt=`curl -X POST ${m}/api/merchant/v1/payout \\
  -H "x-api-key: YKP_OUT_votre_cle" \\
  -H "Content-Type: application/json" \\
  -d '{
    "user_id": 578965468,
    "country": "CM", "operator": "MTN",
    "phone": "237687194830", "beneficiaryName": "Jane Doe", "amount": 5000,
    "feeBearer": "SENDER"
  }'`,gt=`const res = await fetch("${m}/api/merchant/v1/payout", {
  method: "POST",
  headers: {
    "x-api-key":    process.env.YOOKPAY_PAYOUT_KEY,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    user_id: 578965468, // ID de votre compte marchand YookPay
    country: "CM", operator: "MTN",
    phone: "237687194830", amount: 5000,
    beneficiaryName: "Jane Doe", // si demandé par l’API
    feeBearer: "SENDER",
    metadata: { userId: 99 },
  }),
});

if (!res.ok) {
  const { error, message } = await res.json();
  // Cas clé : "InsufficientFunds" → rechargez votre wallet
  throw new Error(\`[\${error}] \${message}\`);
}

const { reference, phoneReceives, amount } = await res.json();
console.log(\`Envoyé: \${phoneReceives} XAF | Débité wallet: \${amount} XAF\`);`,vt=`import os, requests

response = requests.post(
    "${m}/api/merchant/v1/payout",
    headers={
        "x-api-key": os.environ["YOOKPAY_PAYOUT_KEY"],
        "Content-Type": "application/json",
    },
    json={
        "user_id": 578965468,
        "country": "CM",
        "operator": "MTN",
        "phone": "237687194830",
        "amount": 5000,
        "beneficiaryName": "Jane Doe",
        "feeBearer": "SENDER",
    },
)
response.raise_for_status()
data = response.json()
print(data["reference"], data["status"], data["phoneReceives"])`,Nt=`<?php
$ch = curl_init("${m}/api/merchant/v1/payout");
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_HTTPHEADER => [
        "x-api-key: " . getenv("YOOKPAY_PAYOUT_KEY"),
        "Content-Type: application/json",
    ],
    CURLOPT_POSTFIELDS => json_encode([
        "user_id" => 578965468,
        "country" => "CM",
        "operator" => "MTN",
        "phone" => "237687194830",
        "amount" => 5000,
        "beneficiaryName" => "Jane Doe",
        "feeBearer" => "SENDER",
    ]),
]);
$body = json_decode(curl_exec($ch), true);
curl_close($ch);
echo $body["reference"] . " : " . $body["status"];`,L=[{flag:"🇨🇲",name:"Cameroun",code:"CM",zone:"XAF",currency:"Franc CFA (BEAC)",dial:"+237",operators:["MTN","ORANGE"]},{flag:"🇨🇬",name:"Congo-Brazzaville",code:"CG",zone:"XAF",currency:"Franc CFA (BEAC)",dial:"+242",operators:["MTN","AIRTEL"]},{flag:"🇬🇦",name:"Gabon",code:"GA",zone:"XAF",currency:"Franc CFA (BEAC)",dial:"+241",operators:["AIRTEL","MTN"]},{flag:"🇬🇭",name:"Ghana",code:"GH",zone:"GHS",currency:"Cedi ghanéen",dial:"+233",operators:["MTN","AIRTEL","VODAFONE"]},{flag:"🇰🇪",name:"Kenya",code:"KE",zone:"KES",currency:"Shilling kényan",dial:"+254",operators:["AIRTEL","MPESA","TKASH"]},{flag:"🇳🇬",name:"Nigeria",code:"NG",zone:"NGN",currency:"Naira nigérian",dial:"+234",operators:["BANK_TRANSFER"]},{flag:"🇷🇼",name:"Rwanda",code:"RW",zone:"RWF",currency:"Franc rwandais",dial:"+250",operators:["MTN","AIRTEL"]},{flag:"🇹🇿",name:"Tanzanie",code:"TZ",zone:"TZS",currency:"Shilling tanzanien",dial:"+255",operators:["AIRTEL","MPESA","TTCL","TIGO_PESA","EZY_PESA","HALO_PESA"]},{flag:"🇺🇬",name:"Ouganda",code:"UG",zone:"UGX",currency:"Shilling ougandais",dial:"+256",operators:["MTN","AIRTEL"]},{flag:"🇨🇮",name:"Côte d'Ivoire",code:"CI",zone:"XOF",currency:"Franc CFA (BCEAO)",dial:"+225",operators:["MTN","ORANGE","MOOV","WAVE"]},{flag:"🇸🇳",name:"Sénégal",code:"SN",zone:"XOF",currency:"Franc CFA (BCEAO)",dial:"+221",operators:["ORANGE","FREE","WAVE"]},{flag:"🇧🇫",name:"Burkina Faso",code:"BF",zone:"XOF",currency:"Franc CFA (BCEAO)",dial:"+226",operators:["ORANGE","MOOV"]},{flag:"🇧🇯",name:"Bénin",code:"BJ",zone:"XOF",currency:"Franc CFA (BCEAO)",dial:"+229",operators:["MTN","MOOV"]},{flag:"🇬🇲",name:"Gambie",code:"GM",zone:"GMD",currency:"Dalasi gambien",dial:"+220",operators:["AFRICELL","QMONEY"]},{flag:"🇬🇳",name:"Guinée-Conakry",code:"GN",zone:"GNF",currency:"Franc guinéen",dial:"+224",operators:["MTN","ORANGE","CELLCOM"]},{flag:"🇲🇱",name:"Mali",code:"ML",zone:"XOF",currency:"Franc CFA (BCEAO)",dial:"+223",operators:["ORANGE","MOOV"]},{flag:"🇳🇪",name:"Niger",code:"NE",zone:"XOF",currency:"Franc CFA (BCEAO)",dial:"+227",operators:["AIRTEL"]},{flag:"🇹🇬",name:"Togo",code:"TG",zone:"XOF",currency:"Franc CFA (BCEAO)",dial:"+228",operators:["TOGOCEL","MOOV"]},{flag:"🇨🇩",name:"Congo RDC",code:"CD",zone:"CDF",currency:"Franc congolais",dial:"+243",operators:["VODACOM","AIRTEL","ORANGE","AFRICELL"]}],J=[{flag:"🇨🇲",country:"CM",name:"Cameroun",zone:"XAF",examples:[{operator:"MTN",flow:"STANDARD",phone:"237671234567",amount:5e3},{operator:"ORANGE",flow:"STANDARD",phone:"237698765432",amount:5e3,note:"Au Cameroun, Orange utilise le flux STANDARD sans OTP."}]},{flag:"🇨🇬",country:"CG",name:"Congo-Brazzaville",zone:"XAF",examples:[{operator:"MTN",flow:"STANDARD",phone:"242061234567",amount:5e3},{operator:"AIRTEL",flow:"STANDARD",phone:"242055678901",amount:5e3}]},{flag:"🇬🇦",country:"GA",name:"Gabon",zone:"XAF",examples:[{operator:"AIRTEL",flow:"STANDARD",phone:"241074123456",amount:5e3},{operator:"MTN",flow:"STANDARD",phone:"241065987654",amount:5e3}]},{flag:"🇬🇭",country:"GH",name:"Ghana",zone:"GHS",examples:[{operator:"MTN",flow:"STANDARD",phone:"233241234567",amount:50},{operator:"AIRTEL",flow:"STANDARD",phone:"233271234567",amount:50},{operator:"VODAFONE",flow:"STANDARD",phone:"233201234567",amount:50}]},{flag:"🇰🇪",country:"KE",name:"Kenya",zone:"KES",examples:[{operator:"AIRTEL",flow:"STANDARD",phone:"254701234567",amount:100},{operator:"MPESA",flow:"STANDARD",phone:"254712345678",amount:100},{operator:"TKASH",flow:"STANDARD",phone:"254722345678",amount:100}]},{flag:"🇨🇮",country:"CI",name:"Côte d'Ivoire",zone:"XOF",examples:[{operator:"MTN",flow:"STANDARD",phone:"2250701234567",amount:1e3},{operator:"ORANGE",flow:"OTP",phone:"2250701234568",amount:1e3,omOtp:"391847",note:"Code OTP requis. Le client compose *#144*82#."},{operator:"MOOV",flow:"STANDARD",phone:"2250101234567",amount:1e3},{operator:"WAVE",flow:"WAVE",phone:"2250701234569",amount:1e3,note:"smsLink retourné dans la réponse → rediriger l'utilisateur vers ce lien."}]},{flag:"🇸🇳",country:"SN",name:"Sénégal",zone:"XOF",examples:[{operator:"ORANGE",flow:"OTP",phone:"221771234567",amount:2e3,omOtp:"582913",note:"Code OTP requis. Le client compose *#144*82#."},{operator:"FREE",flow:"STANDARD",phone:"221761234567",amount:2e3},{operator:"WAVE",flow:"WAVE",phone:"221781234567",amount:2e3,note:"smsLink retourné dans la réponse → rediriger l'utilisateur vers ce lien."}]},{flag:"🇧🇫",country:"BF",name:"Burkina Faso",zone:"XOF",examples:[{operator:"ORANGE",flow:"OTP",phone:"22670123456",amount:2e3,omOtp:"471829",note:"Code OTP requis. Le client compose *#144*82#."},{operator:"MOOV",flow:"STANDARD",phone:"22675123456",amount:2e3}]},{flag:"🇧🇯",country:"BJ",name:"Bénin",zone:"XOF",examples:[{operator:"MTN",flow:"STANDARD",phone:"22997123456",amount:1e3},{operator:"MOOV",flow:"STANDARD",phone:"22995123456",amount:1e3}]},{flag:"🇬🇲",country:"GM",name:"Gambie",zone:"GMD",examples:[{operator:"AFRICELL",flow:"STANDARD",phone:"2207012345",amount:500},{operator:"QMONEY",flow:"QMONEY",phone:"2206012345",amount:500,note:"Un code OTP QMoney est envoyé au client pour confirmer le paiement."}]},{flag:"🇳🇪",country:"NE",name:"Niger",zone:"XOF",examples:[{operator:"AIRTEL",flow:"STANDARD",phone:"22790123456",amount:500}]},{flag:"🇳🇬",country:"NG",name:"Nigeria",zone:"NGN",examples:[{operator:"BANK_TRANSFER",flow:"STANDARD",amount:1e3,note:"Si la réponse contient paymentLink, redirigez le payeur vers cette page sécurisée."}]},{flag:"🇷🇼",country:"RW",name:"Rwanda",zone:"RWF",examples:[{operator:"MTN",flow:"STANDARD",phone:"250781234567",amount:500},{operator:"AIRTEL",flow:"STANDARD",phone:"250731234567",amount:500}]},{flag:"🇬🇳",country:"GN",name:"Guinée-Conakry",zone:"GNF",examples:[{operator:"MTN",flow:"STANDARD",phone:"224621234567",amount:1e4},{operator:"ORANGE",flow:"OTP",phone:"224622345678",amount:1e4,omOtp:"738291",note:"Code OTP requis. Le client compose *#144*82#."},{operator:"CELLCOM",flow:"STANDARD",phone:"224631234567",amount:1e4}]},{flag:"🇲🇱",country:"ML",name:"Mali",zone:"XOF",examples:[{operator:"ORANGE",flow:"OTP",phone:"22376123456",amount:2e3,omOtp:"192847",note:"Code OTP requis. Le client compose *#144*82#."},{operator:"MOOV",flow:"STANDARD",phone:"22366123456",amount:2e3}]},{flag:"🇹🇬",country:"TG",name:"Togo",zone:"XOF",examples:[{operator:"TOGOCEL",flow:"STANDARD",phone:"22890123456",amount:1e3},{operator:"MOOV",flow:"STANDARD",phone:"22891123456",amount:1e3}]},{flag:"🇹🇿",country:"TZ",name:"Tanzanie",zone:"TZS",examples:[{operator:"AIRTEL",flow:"STANDARD",phone:"255681234567",amount:1e3},{operator:"MPESA",flow:"STANDARD",phone:"255741234567",amount:1e3},{operator:"TTCL",flow:"STANDARD",phone:"255711234567",amount:1e3},{operator:"TIGO_PESA",flow:"STANDARD",phone:"255651234567",amount:1e3},{operator:"EZY_PESA",flow:"STANDARD",phone:"255621234567",amount:1e3},{operator:"HALO_PESA",flow:"STANDARD",phone:"255621234568",amount:1e3}]},{flag:"🇺🇬",country:"UG",name:"Ouganda",zone:"UGX",examples:[{operator:"MTN",flow:"STANDARD",phone:"256771234567",amount:1e3},{operator:"AIRTEL",flow:"STANDARD",phone:"256701234567",amount:1e3}]},{flag:"🇨🇩",country:"CD",name:"Congo RDC",zone:"CDF",examples:[{operator:"VODACOM",flow:"STANDARD",phone:"243812345678",amount:5e3},{operator:"AIRTEL",flow:"STANDARD",phone:"243991234567",amount:5e3},{operator:"ORANGE",flow:"OTP",phone:"243843456789",amount:5e3,omOtp:"629183",note:"Code OTP requis. Le client compose *#144*82#."},{operator:"AFRICELL",flow:"STANDARD",phone:"243851234567",amount:5e3}]}];function Tt(a,n){return["{",'  "user_id": 578965468,',`  "country":  "${a}",`,`  "operator": "${n.operator}",`,...n.phone?[`  "phone":    "${n.phone}",`]:[],`  "amount":   ${n.amount}${n.omOtp?",":""}`,...n.omOtp?[`  "omOtp":   "${n.omOtp}"  // code OTP à 6 chiffres`]:[],"}"].join(`
`)}const At={STANDARD:{label:"STANDARD",cls:"bg-indigo-500/15 text-indigo-300 border-indigo-500/30"},OTP:{label:"OTP",cls:"bg-orange-500/15 text-orange-300 border-orange-500/30"},WAVE:{label:"WAVE",cls:"bg-blue-500/15 text-blue-300 border-blue-500/30"},QMONEY:{label:"QMONEY",cls:"bg-purple-500/15 text-purple-300 border-purple-500/30"}};function qt(){const[a,n]=N.useState("node-axios"),[d,p]=N.useState("double"),[r,c]=N.useState("CM"),[h,i]=N.useState(!1),P=N.useRef(null),w=N.useRef(null);N.useEffect(()=>{if(!h)return;w.current?.focus();const t=l=>{if(l.key==="Escape"){i(!1);return}if(l.key!=="Tab")return;const b=document.getElementById("docs-mobile-navigation")?.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');if(!b?.length)return;const z=b[0],$=b[b.length-1];l.shiftKey&&document.activeElement===z?(l.preventDefault(),$.focus()):!l.shiftKey&&document.activeElement===$&&(l.preventDefault(),z.focus())};return window.addEventListener("keydown",t),()=>{window.removeEventListener("keydown",t),P.current?.focus()}},[h]);const S=N.useMemo(()=>K("payin",m,{"curl-curl":st,"node-native":at,"python-requests":nt,"php-curl":rt}),[]),j=N.useMemo(()=>K("payout",m,{"curl-curl":bt,"node-native":gt,"python-requests":vt,"php-curl":Nt}),[]),y=L.filter(t=>t.zone==="XAF"),Y=L.filter(t=>t.zone==="XOF"),k=L.filter(t=>t.zone==="CDF"),A=L.filter(t=>!["XAF","XOF","CDF"].includes(t.zone));return e.jsxs("div",{className:`api-docs min-h-screen bg-background text-foreground font-sans ${d==="single"?"layout-single-column":""}`,children:[e.jsx("header",{className:"docs-header sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-md",children:e.jsxs("div",{className:"docs-header-inner max-w-[1400px] mx-auto px-5 sm:px-8 flex items-center justify-between gap-3",children:[e.jsxs("div",{className:"flex min-w-0 items-center gap-3",children:[e.jsx("button",{type:"button",ref:P,className:"docs-menu-button",onClick:()=>i(!0),"aria-label":"Ouvrir la navigation","aria-expanded":h,"aria-controls":"docs-mobile-navigation",children:e.jsx(ee,{className:"h-5 w-5","aria-hidden":"true"})}),e.jsx(R,{href:"/","aria-label":"Accueil YookPay",className:"flex shrink-0 items-center",children:e.jsx(F,{size:"md",showText:!1})})]}),e.jsx("div",{className:"flex shrink-0 items-center",children:e.jsxs("details",{className:"docs-settings",children:[e.jsxs("summary",{className:"docs-settings-trigger",children:[e.jsx(te,{className:"docs-settings-globe","aria-hidden":"true"}),e.jsx("span",{children:"Documentation Settings"}),e.jsx(Q,{className:"docs-settings-chevron","aria-hidden":"true"})]}),e.jsxs("div",{className:"docs-settings-panel",children:[e.jsxs("div",{className:"docs-settings-row",children:[e.jsx("span",{className:"docs-settings-label",children:"ENVIRONMENT"}),e.jsx("span",{className:"docs-settings-static",children:"Production"})]}),e.jsxs("label",{className:"docs-settings-row",htmlFor:"docs-layout-select",children:[e.jsx("span",{className:"docs-settings-label",children:"LAYOUT"}),e.jsxs("select",{id:"docs-layout-select",className:"docs-settings-select",value:d,onChange:t=>p(t.target.value),children:[e.jsx("option",{value:"double",children:"Double Column"}),e.jsx("option",{value:"single",children:"Single Column"})]})]}),e.jsxs("label",{className:"docs-settings-row",htmlFor:"docs-language-select",children:[e.jsx("span",{className:"docs-settings-label",children:"LANGUAGE"}),e.jsx("select",{id:"docs-language-select",className:"docs-settings-select",value:a,onChange:t=>n(t.target.value),children:M.map(t=>e.jsx("option",{value:t.value,children:t.label},t.value))})]}),e.jsxs("div",{className:"docs-settings-row docs-settings-theme-row",children:[e.jsx("span",{className:"docs-settings-label",children:"THEME"}),e.jsx(se,{className:"docs-settings-theme-toggle"})]}),e.jsxs("div",{className:"docs-settings-base",children:[e.jsx("span",{className:"docs-settings-label",children:"BASE URL"}),e.jsx("code",{children:m})]})]})]})})]})}),h&&e.jsx("div",{className:"docs-drawer-layer",onClick:()=>i(!1),children:e.jsxs("aside",{id:"docs-mobile-navigation",className:"docs-drawer",role:"dialog","aria-modal":"true","aria-label":"Navigation de la documentation",onClick:t=>t.stopPropagation(),children:[e.jsxs("div",{className:"docs-drawer-top",children:[e.jsx(F,{size:"sm"}),e.jsx("button",{ref:w,type:"button",className:"docs-close-button","aria-label":"Fermer la navigation",onClick:()=>i(!1),children:e.jsx(ne,{className:"h-5 w-5","aria-hidden":"true"})})]}),e.jsx(W,{mobile:!0,onNavigate:()=>i(!1)})]})}),e.jsxs("div",{className:"docs-layout max-w-[1400px] mx-auto px-4 sm:px-8 flex gap-8 py-8 sm:py-10",children:[e.jsx("aside",{className:"docs-desktop-sidebar",children:e.jsx(W,{})}),e.jsxs("main",{className:"flex-1 min-w-0 space-y-16",children:[e.jsxs(x,{id:"intro",children:[e.jsxs("div",{className:"space-y-4",children:[e.jsx("h1",{className:"text-4xl sm:text-5xl font-extrabold leading-tight",children:"Guide d'intégration"}),e.jsx("p",{className:"text-lg text-white/55 leading-relaxed max-w-2xl",children:"Créez des dépôts et retraits Mobile Money ou USDT depuis votre serveur. Cette page décrit les requêtes, les réponses et le suivi des transactions."})]}),e.jsxs(f,{type:"warn",children:[e.jsx("strong",{children:"Changement requis :"})," ",e.jsx(s,{children:"user_id"})," est maintenant obligatoire dans les corps PayIn et Payout v1. Il doit correspondre à l’identifiant public à 9 chiffres de votre compte YookPay (affiché dans Paramètres et Clés API) et appartenir au propriétaire de la clé utilisée."]}),e.jsx("ul",{className:"docs-intro-facts",children:[{title:"Création d'une transaction",desc:"La réponse contient sa référence et son statut PENDING."},{title:"Paramètres de requête",desc:"Précisez le pays, l’opérateur et le type d’opération dans chaque appel."},{title:"HTTPS · SHA-256",desc:"Clés hachées, jamais stockées en clair."}].map(t=>e.jsxs("li",{children:[e.jsxs("strong",{children:[t.title," :"]})," ",t.desc]},t.title))}),e.jsxs("div",{className:"docs-connection-info",children:[e.jsxs("div",{children:[e.jsx("span",{children:"Base URL"}),e.jsx("code",{children:m})]}),e.jsxs("div",{children:[e.jsx("span",{children:"Authentification"}),e.jsx("code",{children:"x-api-key"})]})]})]}),e.jsxs(x,{id:"quickstart",children:[e.jsx(g,{icon:Ee,label:"Démarrage rapide",color:"text-yellow-400"}),e.jsx("p",{className:"text-white/50 text-sm",children:"Effectuez votre premier paiement en 4 étapes."}),e.jsx("div",{className:"relative space-y-0",children:[{n:"1",title:"Créer un compte",body:"Inscrivez-vous sur YookPay. C'est gratuit.",cta:e.jsx(R,{href:"/register",children:e.jsxs(I,{size:"sm",variant:"outline",className:"border-white/20 text-white/70 hover:text-white hover:bg-white/5 h-7 text-xs gap-1.5 mt-2",children:["S'inscrire ",e.jsx(_,{className:"h-3 w-3"})]})})},{n:"2",title:"Valider votre identité (KYB)",body:"Tableau de bord → KYC/KYB. Soumettez vos documents. La validation prend de 24 à 48 h. Le KYB est obligatoire pour activer l'API."},{n:"3",title:"Générer vos clés API",body:"Dans le tableau de bord, ouvrez Clés API. Créez une clé Payin (YKP_IN_…) pour les dépôts Mobile Money ou crypto, ou une clé Payout (YKP_OUT_…) pour les retraits. Copiez la clé tout de suite, elle ne sera plus affichée.",cta:e.jsx(R,{href:"/api-keys",children:e.jsxs(I,{size:"sm",variant:"outline",className:"border-white/20 text-white/70 hover:text-white hover:bg-white/5 h-7 text-xs gap-1.5 mt-2",children:["Mes clés API ",e.jsx(_,{className:"h-3 w-3"})]})})},{n:"4",title:"Appeler l'API depuis votre serveur",body:"Stockez la clé dans une variable d'environnement et appelez l'endpoint souhaité (voir ci-dessous). Ne mettez jamais de clé dans du code frontend ou mobile."}].map((t,l,v)=>e.jsxs("div",{className:"flex gap-4",children:[e.jsxs("div",{className:"docs-step-marker",children:[e.jsxs("span",{children:[t.n,"."]}),l<v.length-1&&e.jsx("div",{className:"docs-step-line"})]}),e.jsxs("div",{className:`flex-1 ${l<v.length-1?"pb-6":""}`,children:[e.jsx("p",{className:"font-semibold text-sm mt-1",children:t.title}),e.jsx("p",{className:"text-sm text-white/45 mt-1 leading-relaxed",children:t.body}),t.cta]})]},t.n))})]}),e.jsxs(x,{id:"auth",children:[e.jsx(g,{icon:le,label:"Authentification",color:"text-indigo-400"}),e.jsxs("p",{className:"text-white/55 text-sm leading-relaxed",children:["Chaque requête doit inclure votre clé API dans l'en-tête HTTP ",e.jsx(s,{children:"x-api-key"}),". L'authentification utilise cet en-tête, sans session, cookie ni jeton JWT."]}),e.jsxs("p",{className:"text-sm text-white/55 leading-relaxed",children:["Utilisez une clé PayIn ",e.jsx(s,{children:"YKP_IN_…"})," pour ",e.jsx(s,{children:"/payin"}),", les dépôts crypto et OTP; une clé Payout ",e.jsx(s,{children:"YKP_OUT_…"})," pour ",e.jsx(s,{children:"/payout"})," et les retraits crypto. Les deux types peuvent lire le statut de leurs propres transactions et consulter les réseaux crypto."]}),e.jsxs("p",{className:"text-sm text-white/55 leading-relaxed",children:[e.jsx(s,{children:"user_id"})," est l’identifiant public à 9 chiffres de votre compte YookPay (visible dans Paramètres et Clés API). Il peut être envoyé en entier ou en chaîne de 9 chiffres. YookPay vérifie qu’il correspond au propriétaire de la clé; il ne permet pas de choisir un autre compte."]}),e.jsx(o,{lang:"http",title:"En-tête requis",code:`POST /api/merchant/v1/payin HTTP/1.1
Host: api.yookpay.com
x-api-key: YKP_IN_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
Content-Type: application/json`}),e.jsxs("div",{className:"docs-key-types",children:[e.jsxs("article",{children:[e.jsxs("div",{className:"docs-key-heading",children:[e.jsx("strong",{children:"Clé Payin"}),e.jsx("code",{children:"YKP_IN_…"})]}),e.jsxs("ul",{children:[e.jsx("li",{children:"Autorise les dépôts Mobile Money et crypto, et les demandes OTP."}),e.jsx("li",{children:"Reçoit les paiements et crédite votre portefeuille."}),e.jsx("li",{children:"Une seule clé active par compte."})]})]}),e.jsxs("article",{children:[e.jsxs("div",{className:"docs-key-heading",children:[e.jsx("strong",{children:"Clé Payout"}),e.jsx("code",{children:"YKP_OUT_…"})]}),e.jsxs("ul",{children:[e.jsx("li",{children:"Autorise les retraits Mobile Money et crypto."}),e.jsx("li",{children:"Envoie de l'argent et débite votre portefeuille."}),e.jsx("li",{children:"Une seule clé active par compte."})]})]})]}),e.jsxs(f,{type:"err",children:[e.jsx("strong",{children:"Ne jamais exposer vos clés côté client."})," Une clé API dans du JavaScript frontend, une application mobile ou un dépôt Git public peut être volée et utilisée pour vider votre wallet. Stockez-la exclusivement dans des ",e.jsx("strong",{children:"variables d'environnement serveur"})," (",e.jsx(s,{children:"process.env.YOOKPAY_PAYIN_KEY"})," en Node.js, ",e.jsx(s,{children:"os.environ"})," en Python, ",e.jsx(s,{children:"getenv()"})," en PHP)."]})]}),e.jsxs(x,{id:"format",children:[e.jsx(g,{icon:Ae,label:"Format & Règles générales",color:"text-white/70"}),e.jsx("div",{className:"grid grid-cols-1 sm:grid-cols-2 gap-3",children:[{t:"JSON uniquement",d:"Corps de requête et réponses sont toujours JSON. En-tête Content-Type: application/json obligatoire."},{t:"Montants entiers",d:"Pas de décimales. Envoyez 5000 (XAF), jamais 5000.00. Les centimes ne sont pas supportés."},{t:"Pays en majuscules",d:'Code ISO-3166 sur 2 lettres. "CM" pas "cm" ni "Cameroun".'},{t:"Opérateurs en majuscules",d:'"MTN" pas "mtn". Doit correspondre exactement aux valeurs du tableau Pays & Opérateurs.'},{t:"Téléphone avec indicatif",d:'Incluez le code pays sans le "+". "237687194830" pour le Cameroun (+237).'},{t:"HTTPS obligatoire",d:"Les requêtes HTTP non chiffrées sont rejetées. Utilisez toujours HTTPS."}].map(t=>e.jsxs("div",{className:"docs-rule",children:[e.jsxs("strong",{children:[t.t," :"]})," ",t.d]},t.t))})]}),e.jsx(q,{label:"POST /payin : encaisser un paiement",icon:ce,color:"text-blue-400"}),e.jsxs(x,{id:"payin",children:[e.jsx("p",{className:"text-white/55 text-sm leading-relaxed",children:"Crée une transaction d’encaissement et crédite votre wallet YookPay après confirmation. Le client suit les instructions affichées sur son téléphone."}),e.jsxs(f,{type:"info",children:["La réponse initiale contient ",e.jsx(s,{children:'status: "PENDING"'}),". Suivez son évolution avec le webhook marchand ou l’endpoint de statut."]}),e.jsx(T,{method:"POST",path:"payin",title:"Initier un encaissement Mobile Money depuis votre marchand",color:"blue"}),e.jsx(o,{lang:"http",title:"Headers",code:Me}),e.jsxs("p",{className:"text-xs text-white/50",children:["Selon le résultat, l’API peut répondre HTTP 200, 201, 202 ou 422. Vérifiez toujours le statut dans le corps; ",e.jsx(s,{children:"PENDING"})," ne confirme pas le paiement."]}),e.jsx(u,{id:"payin-params",label:"Paramètres de la requête (Body JSON)"}),e.jsx(D,{rows:[{name:"user_id",type:"integer | string",req:!0,desc:"Identifiant public à 9 chiffres de votre compte marchand YookPay (Paramètres / Clés API). Doit correspondre au propriétaire de la clé.",ex:"578965468"},{name:"country",type:"string",req:!0,desc:"Code pays ISO-3166 en 2 lettres MAJUSCULES.",ex:"CM"},{name:"operator",type:"string",req:!0,desc:"Opérateur Mobile Money en MAJUSCULES. Voir tableau Pays & Opérateurs.",ex:"MTN"},{name:"phone",type:"string",req:!0,desc:"Numéro du payeur avec indicatif pays, sans le +. Min 6 chiffres, max 20.",ex:"237687194830"},{name:"amount",type:"integer",req:!0,desc:"Montant entier en devise locale. Pas de décimales.",ex:"5000"},{name:"name",type:"string",req:!1,desc:"Nom complet du payeur, si demandé par l’API.",ex:"Jane Doe"},{name:"email",type:"string",req:!1,desc:"Adresse email du payeur, si demandée par l’API.",ex:"jane@example.com"},{name:"omOtp",type:"string",req:!1,desc:"Code à usage unique; transmettez-le uniquement si le flux actif le demande.",ex:"123456"},{name:"reference",type:"string",req:!0,desc:"Référence commande/transaction obligatoire de votre site marchand, affichée dans l’historique YookPay (alias : externalReference, merchantReference, orderId, ou metadata.orderId).",ex:"CMD-42"},{name:"notificationUrl",type:"string",req:!1,desc:"URL HTTPS publique recevant les notifications signées. Obligatoire si aucune URL webhook n’est configurée dans Paramètres → Webhooks marchands (alias acceptés : webhook_url, callback_url).",ex:"https://merchant.example/webhooks/yookpay"},{name:"metadata",type:"object",req:!1,desc:"Objet JSON libre pour vos références internes. Renvoyé dans les réponses.",ex:'{"orderId":"CMD-42"}'}]}),e.jsx(u,{id:"payin-response",label:"Réponse de succès"}),e.jsx(E,{request:e.jsx(o,{lang:"json",title:"Corps envoyé",code:V}),response:e.jsx(o,{lang:"json",title:"Réponse reçue",code:_e})}),e.jsx(C,{rows:[{name:"reference",type:"string",desc:"Référence unique YookPay (ex: YPY-M9X1A2-K7TQ). Stockez-la en base de données pour le suivi."},{name:"status",type:"string",desc:'Statut actuel à la réponse : "PENDING" ou statut final.'},{name:"flow",type:"string",desc:'"STANDARD", "OTP", "WAVE", "QMONEY", "REDIRECT", "TWO_STEP" ou "SOFTPAY". Indique les étapes de validation.'},{name:"smsLink",type:"string?",desc:"Lien externe lorsqu’un flux de redirection le retourne."},{name:"paymentLink",type:"string?",desc:"Lien de paiement externe retourné lorsque le flux actif le demande."},{name:"actionLinks",type:"array?",desc:"Liens d’action requis par le flux actif, lorsqu’ils sont retournés."},{name:"qrCodeDataUrl",type:"string?",desc:"QR code de paiement encodé en data URL lorsqu’il est fourni."},{name:"amount",type:"integer",desc:"Montant brut envoyé (= votre champ amount)."},{name:"netAmount",type:"integer",desc:"Montant crédité dans votre wallet après frais. netAmount = amount − feeAmount."},{name:"feeAmount",type:"integer",desc:"Total des frais appliqués, taxes incluses lorsqu’elles s’appliquent."},{name:"feeRate",type:"number",desc:"Taux de frais appliqué, en proportion décimale."},{name:"currency",type:"string",desc:"Devise déduite du pays : XAF (CM/CG/GA), XOF (autres), CDF (CD)."},{name:"transactionId",type:"integer",desc:"Identifiant interne YookPay de la transaction."}]}),e.jsx(u,{id:"payin-code",label:"Exemples de code"}),e.jsx(o,{lang:a,title:U(a),code:S[a]})]}),e.jsx(q,{label:"POST /payout : distribuer de l'argent",icon:de,color:"text-purple-400"}),e.jsxs(x,{id:"payout",children:[e.jsx("p",{className:"text-white/55 text-sm leading-relaxed",children:"Envoie de l'argent depuis votre wallet YookPay vers un numéro Mobile Money. Utilisé pour : remboursements, salaires, commissions, cashback, transferts."}),e.jsxs(f,{type:"warn",children:["Le wallet est débité ",e.jsx("strong",{children:"immédiatement"}),". En cas de FAILED ou EXPIRED, le montant est automatiquement remboursé par le système d'expiration."]}),e.jsx(u,{id:"payout-fearbearer",label:"feeBearer : qui paie les frais ?"}),e.jsxs("p",{className:"text-white/50 text-sm leading-relaxed mb-4",children:["Le champ ",e.jsx(s,{children:"feeBearer"})," détermine si c'est vous (SENDER) ou le destinataire (RECIPIENT) qui supporte les frais de la transaction."]}),e.jsxs("div",{className:"grid grid-cols-1 sm:grid-cols-2 gap-4",children:[e.jsxs("div",{className:"rounded-xl border border-purple-500/30 bg-purple-500/5 p-5 space-y-3",children:[e.jsxs("div",{className:"flex items-center justify-between",children:[e.jsx("code",{className:"font-mono font-bold text-purple-300",children:'"SENDER"'}),e.jsx("span",{className:"text-[11px] text-white/30 border border-white/10 px-2 py-0.5 rounded",children:"défaut"})]}),e.jsxs("p",{className:"text-xs text-white/50 leading-relaxed",children:["Vous payez les frais ",e.jsx("em",{children:"en plus"}),". Le destinataire reçoit exactement le montant demandé."]}),e.jsxs("div",{className:"rounded-lg bg-black/30 border border-white/10 p-3 font-mono text-xs space-y-1.5",children:[e.jsxs("div",{className:"flex justify-between text-white/50",children:[e.jsx("span",{children:"Votre wallet débité"}),e.jsx("span",{className:"text-red-400",children:"amount + frais"})]}),e.jsxs("div",{className:"flex justify-between text-white/40 text-[11px]",children:[e.jsx("span",{children:"dont frais"}),e.jsx("span",{children:"feeAmount"})]}),e.jsxs("div",{className:"flex justify-between border-t border-white/10 pt-2 mt-1 font-bold",children:[e.jsx("span",{className:"text-white/70",children:"Téléphone reçoit"}),e.jsx("span",{className:"text-green-400",children:"amount ✓"})]})]}),e.jsx("p",{className:"text-[11px] text-white/30",children:"Usage : salaires, remboursements (montant exact garanti au destinataire)"})]}),e.jsxs("div",{className:"rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-5 space-y-3",children:[e.jsx("code",{className:"font-mono font-bold text-indigo-300",children:'"RECIPIENT"'}),e.jsx("p",{className:"text-xs text-white/50 leading-relaxed",children:"Les frais sont déduits du montant reçu. Votre wallet est débité exactement du montant saisi."}),e.jsxs("div",{className:"rounded-lg bg-black/30 border border-white/10 p-3 font-mono text-xs space-y-1.5",children:[e.jsxs("div",{className:"flex justify-between text-white/50",children:[e.jsx("span",{children:"Votre wallet débité"}),e.jsx("span",{className:"text-red-400",children:"amount"})]}),e.jsxs("div",{className:"flex justify-between text-white/40 text-[11px]",children:[e.jsx("span",{children:"frais déduits du reçu"}),e.jsx("span",{children:"feeAmount"})]}),e.jsxs("div",{className:"flex justify-between border-t border-white/10 pt-2 mt-1 font-bold",children:[e.jsx("span",{className:"text-white/70",children:"Téléphone reçoit"}),e.jsx("span",{className:"text-yellow-400",children:"amount − frais"})]})]}),e.jsx("p",{className:"text-[11px] text-white/30",children:"Usage : cashback, bonus (votre coût est fixe, connu à l'avance)"})]})]}),e.jsx(T,{method:"POST",path:"payout",title:"Envoyer de l'argent vers un numéro Mobile Money",color:"purple"}),e.jsx(o,{lang:"http",title:"Headers",code:ze}),e.jsx("p",{className:"text-xs text-white/50",children:"L’API répond généralement HTTP 201 ou 202; un échec confirmé peut retourner HTTP 422. Vérifiez toujours le statut dans le corps."}),e.jsx(u,{id:"payout-params",label:"Paramètres de la requête (Body JSON)"}),e.jsx(D,{rows:[{name:"user_id",type:"integer | string",req:!0,desc:"Identifiant public à 9 chiffres de votre compte marchand YookPay (Paramètres / Clés API). Doit correspondre au propriétaire de la clé payout.",ex:"578965468"},{name:"country",type:"string",req:!0,desc:"Code pays ISO-3166 en 2 lettres MAJUSCULES.",ex:"CM"},{name:"operator",type:"string",req:!0,desc:"Opérateur Mobile Money en MAJUSCULES.",ex:"MTN"},{name:"phone",type:"string",req:!0,desc:"Numéro du destinataire avec indicatif pays, sans le +.",ex:"237687194830"},{name:"beneficiaryName",type:"string",req:!1,desc:"Nom complet du bénéficiaire, si demandé par l’API.",ex:"Jane Doe"},{name:"bankCode",type:"string",req:!1,desc:"Code bancaire, requis avec accountNumber pour un retrait bancaire au Nigeria.",ex:"058"},{name:"accountNumber",type:"string",req:!1,desc:"Numéro du compte bancaire, requis avec bankCode pour un retrait bancaire au Nigeria.",ex:"0123456789"},{name:"amount",type:"integer",req:!0,desc:"Montant entier à envoyer en devise locale.",ex:"5000"},{name:"feeBearer",type:"string",req:!1,desc:'"SENDER" (défaut) : vous payez les frais. "RECIPIENT" : frais déduits du montant reçu.',ex:"SENDER"},{name:"reference",type:"string",req:!0,desc:"Référence commande/transaction obligatoire de votre site marchand, affichée dans l’historique YookPay (alias : externalReference, merchantReference, orderId, ou metadata.orderId).",ex:"REMBOURSEMENT-42"},{name:"notificationUrl",type:"string",req:!1,desc:"URL HTTPS publique recevant les notifications signées. Obligatoire si aucune URL webhook n’est configurée dans Paramètres → Webhooks marchands (alias acceptés : webhook_url, callback_url).",ex:"https://merchant.example/webhooks/yookpay"},{name:"metadata",type:"object",req:!1,desc:"Objet JSON libre pour vos références internes.",ex:'{"userId":99}'}]}),e.jsx(u,{id:"payout-response",label:"Réponse de succès"}),e.jsx(E,{request:e.jsx(o,{lang:"json",title:"Corps envoyé",code:qe}),response:e.jsx(o,{lang:"json",title:"Réponse reçue",code:Le})}),e.jsx(C,{rows:[{name:"reference",type:"string",desc:"Référence unique YookPay. Stockez-la pour le suivi."},{name:"status",type:"string",desc:'Toujours "PENDING" à la réponse. Évolue en SUCCESS ou FAILED.'},{name:"amount",type:"integer",desc:"Total débité de votre wallet. Inclut les frais si feeBearer = SENDER."},{name:"phoneReceives",type:"integer",desc:"Ce que le destinataire reçoit effectivement sur son téléphone."},{name:"feeAmount",type:"integer",desc:"Total des frais appliqués, taxes incluses lorsqu’elles s’appliquent."},{name:"feeRate",type:"number",desc:"Taux de frais appliqué, en proportion décimale."},{name:"currency",type:"string",desc:"Devise de la transaction."},{name:"transactionId",type:"integer",desc:"Identifiant interne YookPay."}]}),e.jsx(u,{id:"payout-code",label:"Exemples de code"}),e.jsx(o,{lang:a,title:U(a),code:j[a]})]}),e.jsxs(x,{id:"amounts-fees",children:[e.jsx(g,{icon:H,label:"Comprendre les montants, frais et taxes"}),e.jsx("p",{className:"text-white/55 text-sm leading-relaxed",children:"Les montants sont des nombres entiers dans la devise de la route. L’API renvoie le taux et le montant exact des frais appliqués à chaque transaction."}),e.jsx("div",{className:"docs-table-wrap",children:e.jsxs("table",{className:"docs-table",children:[e.jsx("thead",{children:e.jsx("tr",{children:["Opération","Montant demandé","Frais","Résultat"].map(t=>e.jsx("th",{children:t},t))})}),e.jsxs("tbody",{children:[e.jsxs("tr",{children:[e.jsx("td",{children:"PayIn"}),e.jsxs("td",{children:[e.jsx(s,{children:"amount"})," payé par le client"]}),e.jsx("td",{children:e.jsx(s,{children:"feeAmount"})}),e.jsxs("td",{children:[e.jsx(s,{children:"netAmount = amount − feeAmount"})," crédité au marchand"]})]}),e.jsxs("tr",{children:[e.jsx("td",{children:"Payout · SENDER"}),e.jsxs("td",{children:[e.jsx(s,{children:"amount"})," reçu par le bénéficiaire"]}),e.jsxs("td",{children:[e.jsx(s,{children:"feeAmount"})," ajouté au débit"]}),e.jsxs("td",{children:["Wallet débité de ",e.jsx(s,{children:"amount + feeAmount"})]})]}),e.jsxs("tr",{children:[e.jsx("td",{children:"Payout · RECIPIENT"}),e.jsxs("td",{children:[e.jsx(s,{children:"amount"})," débité du wallet"]}),e.jsxs("td",{children:[e.jsx(s,{children:"feeAmount"})," déduit"]}),e.jsxs("td",{children:["Bénéficiaire reçoit ",e.jsx(s,{children:"amount − feeAmount"})]})]})]})]})}),e.jsxs("p",{className:"text-sm text-white/55 leading-relaxed",children:[e.jsx(s,{children:"feeRate"})," est une proportion décimale : ",e.jsx(s,{children:"0.015"})," signifie 1,5 %. Le montant final tient aussi compte des règles de frais applicables à votre compte. Consultez ",e.jsx(s,{children:"GET /api/merchant/v1/catalog"})," avant l’intégration, puis utilisez le ",e.jsx(s,{children:"feeAmount"})," de la réponse de transaction comme valeur définitive."]}),e.jsxs(f,{type:"info",children:["Quand une taxe s’applique, elle est calculée sur les frais marchands avant taxe, pas sur le montant principal. YookPay l’ajoute ensuite aux frais totaux. L’API ne retourne pas de champ de taxe séparé : ne rajoutez pas de montant à ",e.jsx(s,{children:"feeAmount"}),"."]})]}),e.jsxs(x,{id:"crypto",children:[e.jsx(g,{icon:ye,label:"Dépôts et retraits crypto USDT",color:"text-emerald-400"}),e.jsxs("p",{className:"text-white/55 text-sm leading-relaxed",children:["Les dépôts crypto utilisent une clé PayIn ",e.jsx(s,{children:"YKP_IN_…"}),"; les retraits utilisent une clé Payout ",e.jsx(s,{children:"YKP_OUT_…"}),". Le compte marchand doit avoir sa vérification KYB approuvée. Les minimums, frais et réseaux sont déterminés par la configuration active de votre compte."]}),e.jsx(u,{id:"crypto-networks",label:"Réseaux et minimums USDT"}),e.jsxs("p",{className:"text-white/55 text-sm leading-relaxed",children:["Appelez d’abord cet endpoint avec une clé PayIn ou Payout. Utilisez exactement le ",e.jsx(s,{children:"assetCode"})," retourné dans les demandes de dépôt et retrait."]}),e.jsx(T,{method:"GET",path:"crypto/networks",title:"Lister les réseaux USDT acceptés et les montants minimums",color:"purple"}),e.jsx(o,{lang:"http",title:"Headers",code:`GET /api/merchant/v1/crypto/networks HTTP/1.1
Host: api.yookpay.com
x-api-key: YKP_IN_ou_YKP_OUT_votre_cle
Accept: application/json`}),e.jsx(o,{lang:"json",title:"Réponse : exemples de réseaux et minimums",code:Fe}),e.jsx(C,{rows:[{name:"currency",type:"string",desc:"Devise crypto proposée : USDT."},{name:"minAmount",type:"number",desc:"Montant minimum d’un dépôt USDT."},{name:"minWithdrawalAmount",type:"number",desc:"Montant minimum d’un retrait USDT."},{name:"networks[].assetCode",type:"string",desc:"Code exact à fournir comme networkCode, par exemple USDT.TRC20."},{name:"networks[].label",type:"string",desc:"Nom lisible du réseau."}]}),e.jsx(u,{id:"crypto-deposit",label:"Créer un dépôt USDT"}),e.jsx("p",{className:"text-white/55 text-sm leading-relaxed",children:"Fournissez le nom et l’email du payeur, choisissez un réseau retourné par le catalogue et transmettez une référence de commande. L’URL de notification peut être fournie dans la requête ou définie dans les paramètres marchands. La réponse contient l’adresse et le montant exact à envoyer; le dépôt ne crédite le wallet qu’après confirmation."}),e.jsx(T,{method:"POST",path:"crypto/deposit",title:"Créer une adresse de dépôt USDT sur le réseau choisi",color:"blue"}),e.jsx(o,{lang:"http",title:"Headers",code:`POST /api/merchant/v1/crypto/deposit HTTP/1.1
Host: api.yookpay.com
x-api-key: YKP_IN_votre_cle
Content-Type: application/json
Accept: application/json`}),e.jsx(E,{request:e.jsx(o,{lang:"json",title:"Corps JSON",code:He}),response:e.jsx(o,{lang:"json",title:"Réponse 201 : dépôt en attente",code:Ge})}),e.jsx(D,{rows:[{name:"user_id",type:"string | integer",req:!0,desc:"Identifiant public à 9 chiffres du compte propriétaire de la clé PayIn.",ex:"578965468"},{name:"amountUsdt",type:"string | number",req:!0,desc:"Montant brut du dépôt, au plus deux décimales et au moins minAmount.",ex:"25.00"},{name:"networkCode",type:"string",req:!0,desc:"Code exact retourné par GET /crypto/networks.",ex:"USDT.TRC20"},{name:"reference",type:"string",req:!0,desc:"Référence de commande de votre site marchand.",ex:"CRYPTO-ORDER-42"},{name:"name",type:"string",req:!0,desc:"Nom du payeur.",ex:"Jane Doe"},{name:"email",type:"email",req:!0,desc:"Adresse email du payeur.",ex:"jane@example.com"},{name:"notificationUrl",type:"URL HTTPS",desc:"Webhook signé; si absent, l’URL enregistrée dans les paramètres du compte est utilisée."},{name:"metadata",type:"object",desc:"Données de rapprochement renvoyées lors du suivi."}]}),e.jsxs("p",{className:"text-sm text-white/55 leading-relaxed",children:["Affichez au payeur ",e.jsx(s,{children:"payAddress"}),", ",e.jsx(s,{children:"payAmount"})," et ",e.jsx(s,{children:"network"}),". Il doit envoyer exactement ce montant sur le réseau indiqué. Enregistrez la référence YookPay ",e.jsx(s,{children:"reference"})," pour le suivi; ",e.jsx(s,{children:"externalReference"})," reprend votre référence de commande."]}),e.jsx(u,{id:"crypto-withdraw",label:"Retirer des USDT vers une adresse"}),e.jsxs("p",{className:"text-white/55 text-sm leading-relaxed",children:["Le retrait est débité du wallet USDT du compte marchand. ",e.jsx(s,{children:"amountUsdt"})," est le débit total; ",e.jsx(s,{children:"netAmount"})," est le montant envoyé après les frais configurés pour votre compte. Vérifiez que l’adresse de destination accepte le réseau sélectionné."]}),e.jsx(T,{method:"POST",path:"crypto/withdraw",title:"Envoyer des USDT du wallet marchand vers une adresse",color:"blue"}),e.jsx(o,{lang:"http",title:"Headers",code:`POST /api/merchant/v1/crypto/withdraw HTTP/1.1
Host: api.yookpay.com
x-api-key: YKP_OUT_votre_cle
Content-Type: application/json
Accept: application/json`}),e.jsx(E,{request:e.jsx(o,{lang:"json",title:"Corps JSON",code:Be}),response:e.jsx(o,{lang:"json",title:"Réponse 201 : retrait en attente",code:Ke})}),e.jsx(D,{rows:[{name:"user_id",type:"string | integer",req:!0,desc:"Identifiant public à 9 chiffres du compte propriétaire de la clé Payout.",ex:"578965468"},{name:"amountUsdt",type:"string | number",req:!0,desc:"Débit total du wallet, au plus deux décimales et au moins minWithdrawalAmount.",ex:"10.00"},{name:"address",type:"string",req:!0,desc:"Adresse compatible avec le réseau sélectionné.",ex:"TExampleCryptoDestinationAddress11111"},{name:"networkCode",type:"string",req:!0,desc:"Code exact retourné par GET /crypto/networks.",ex:"USDT.TRC20"},{name:"reference",type:"string",req:!0,desc:"Référence de commande de votre site marchand.",ex:"CRYPTO-PAYOUT-42"},{name:"notificationUrl",type:"URL HTTPS",desc:"Webhook signé; si absent, l’URL enregistrée dans les paramètres du compte est utilisée."},{name:"metadata",type:"object",desc:"Données de rapprochement renvoyées lors du suivi."}]}),e.jsxs(f,{type:"warn",children:["Les deux opérations commencent en statut ",e.jsx(s,{children:"PENDING"}),". Attendez le webhook signé ou interrogez l’endpoint de suivi avec la référence YookPay. Si la réponse signale un résultat incertain, ne relancez pas l’opération avant d’avoir vérifié cette référence."]})]}),e.jsxs(x,{id:"tx-get",children:[e.jsx(g,{icon:pe,label:"Vérifier une transaction",color:"text-violet-400"}),e.jsxs("p",{className:"text-white/55 text-sm leading-relaxed",children:["Consultez le statut par la référence YPY-… ou par l’identifiant numérique ",e.jsx(s,{children:"transactionId"}),". Les deux endpoints acceptent une clé PayIn ou Payout et ne retournent que les transactions de votre compte."]}),e.jsx(T,{method:"GET",path:"transaction/{reference}",title:"Récupérer les détails et le statut d'une transaction par sa référence YPY-…",color:"purple"}),e.jsx(o,{lang:"http",title:"Headers",code:`GET /api/merchant/v1/transaction/YPY-M9X1A2-K7TQ HTTP/1.1
Host: api.yookpay.com
x-api-key: YKP_IN_votre_cle
Accept: application/json`}),e.jsx("div",{className:"rounded-xl border border-violet-500/20 bg-violet-500/5 p-4 flex flex-wrap gap-6 text-sm",children:[{label:"Authentification",value:"x-api-key (payin ou payout)",mono:!1},{label:"Méthode",value:"GET",mono:!0},{label:"Paramètre URL",value:"{reference} = YPY-XXXXXX-XXXX",mono:!0}].map(t=>e.jsxs("div",{children:[e.jsx("p",{className:"text-[11px] uppercase tracking-widest text-white/25 mb-1",children:t.label}),t.mono?e.jsx("code",{className:"font-mono text-violet-300 text-xs",children:t.value}):e.jsx("p",{className:"text-white/60 text-xs",children:t.value})]},t.label))}),e.jsx(u,{id:"tx-get-resp",label:"Réponse"}),e.jsxs("div",{className:"grid grid-cols-1 lg:grid-cols-2 gap-4",children:[e.jsx(o,{lang:"json",title:"200 OK : transaction trouvée",code:Ye}),e.jsx(o,{lang:"json",title:"404 Not Found : référence inconnue ou autre compte",code:Ue})]}),e.jsx(C,{rows:[{name:"reference",type:"string",desc:"Référence YookPay (YPY-…)."},{name:"status",type:"string",desc:"PENDING · SUCCESS · FAILED · EXPIRED"},{name:"type",type:"string",desc:"DEPOSIT (payin) ou WITHDRAWAL (payout)."},{name:"amount",type:"number",desc:"Montant brut de la transaction."},{name:"netAmount",type:"number",desc:"Montant net après frais."},{name:"feeAmount",type:"number",desc:"Total des frais appliqués, taxes incluses lorsqu’elles s’appliquent."},{name:"feeRate",type:"number",desc:"Taux de frais appliqué."},{name:"currency",type:"string",desc:"Devise retournée par le catalogue pour le pays."},{name:"country",type:"string",desc:"Code pays (CM, SN, CI…)."},{name:"operator",type:"string",desc:"Opérateur Mobile Money."},{name:"phone",type:"string",desc:"Numéro de téléphone du client."},{name:"metadata",type:"object?",desc:"Données personnalisées passées à la création (orderId, userId…)."},{name:"createdAt",type:"datetime",desc:"Horodatage de création (ISO 8601 UTC)."},{name:"updatedAt",type:"datetime",desc:"Horodatage de la dernière mise à jour du statut."}]}),e.jsx(u,{id:"tx-get-code",label:"Exemples de code"}),e.jsxs("div",{className:"grid grid-cols-1 lg:grid-cols-2 gap-4",children:[e.jsx(o,{lang:"bash",title:"cURL",code:`curl -X GET ${m}/api/merchant/v1/transaction/YPY-M9X1A2-K7TQ \\
  -H "x-api-key: YKP_IN_votre_cle"`}),e.jsx(o,{lang:"js",title:"Node.js Axios : référence",code:et})]}),e.jsx(u,{id:"tx-get-id",label:"Consulter par transactionId"}),e.jsx(T,{method:"GET",path:"transaction/id/{transactionId}",title:"Récupérer le statut avec l’identifiant numérique de la réponse",color:"purple"}),e.jsx(o,{lang:"http",title:"Headers",code:`GET /api/merchant/v1/transaction/id/412 HTTP/1.1
Host: api.yookpay.com
x-api-key: YKP_IN_votre_cle
Accept: application/json`}),e.jsx(o,{lang:"js",title:"Node.js Axios",code:Ze}),e.jsx("p",{className:"text-xs text-white/50",children:"Le corps de réponse est le même que pour la recherche par référence. Une transaction inexistante ou appartenant à un autre compte retourne HTTP 404."}),e.jsxs(f,{type:"info",children:[e.jsx("strong",{children:"Cas d'usage principal :"})," après avoir initié un payin ou payout et stocké la référence YPY-… en base de données, interrogez cet endpoint depuis votre backend pour vérifier le statut sans avoir à ouvrir le tableau de bord."]}),e.jsxs(f,{type:"warn",children:[e.jsx("strong",{children:"Isolation par compte :"})," une clé API ne peut accéder qu'aux transactions de son propre compte. Toute tentative d'accès à une référence ou un identifiant appartenant à un autre marchand retourne HTTP 404."]})]}),e.jsx(q,{label:"Flows de paiement",icon:G,color:"text-cyan-400"}),e.jsxs(x,{id:"flows",children:[e.jsx(g,{icon:G,label:"Flux de paiement : validation par le client",color:"text-cyan-400"}),e.jsxs("p",{className:"text-white/55 text-sm leading-relaxed",children:["Le champ ",e.jsx(s,{children:"flow"})," indique les étapes que votre intégration doit suivre après la réponse."]}),e.jsx("div",{className:"grid grid-cols-1 sm:grid-cols-3 gap-3",children:[{id:"STANDARD",ops:"Confirmation sur téléphone",desc:"Le client suit les instructions retournées pour confirmer le paiement."},{id:"OTP",ops:"Code à usage unique",desc:"Suivez le mode et le code indiqués par le catalogue."},{id:"WAVE",ops:"Lien de paiement",desc:"Retournez le smsLink fourni à votre interface client."}].map(t=>e.jsxs("div",{className:"docs-flow-summary",children:[e.jsx("p",{className:"font-semibold",children:t.id}),e.jsx("p",{className:"text-[11px] opacity-70 font-medium",children:t.ops}),e.jsx("p",{className:"text-xs opacity-60 leading-relaxed",children:t.desc})]},t.id))}),e.jsxs("div",{id:"flows-standard",className:"scroll-mt-24 space-y-4 pt-4",children:[e.jsx("h3",{className:"text-base font-bold text-emerald-300 border-b border-emerald-500/20 pb-2",children:"STANDARD : validation sur le téléphone"}),e.jsxs("p",{className:"text-white/50 text-sm leading-relaxed",children:["Après l’appel à ",e.jsx(s,{children:"/payin"}),", le client suit les instructions affichées sur son téléphone pour confirmer le paiement."]}),e.jsx(E,{request:e.jsx(o,{lang:"json",title:"Requête STANDARD (MTN)",code:V}),response:e.jsx(o,{lang:"json",title:"Réponse : flow STANDARD",code:ct})}),e.jsx(f,{type:"ok",children:"Après l’appel, suivez le résultat avec le webhook marchand ou l’endpoint de statut."})]}),e.jsxs("div",{id:"flows-otp",className:"scroll-mt-24 space-y-4 pt-6",children:[e.jsx("h3",{className:"text-base font-bold text-orange-300 border-b border-orange-500/20 pb-2",children:"OTP / USSD : validation par code"}),e.jsxs("p",{className:"text-white/50 text-sm leading-relaxed",children:["Consultez ",e.jsx(s,{children:"GET /api/merchant/v1/catalog"})," avant le paiement. Une route qui exige un code expose ",e.jsx(s,{children:"payin.otp.required"}),", son ",e.jsx(s,{children:"mode"})," et, pour l’USSD, son ",e.jsx(s,{children:"ussdCode"}),"."]}),e.jsxs("div",{className:"space-y-3 text-sm text-white/55 leading-relaxed",children:[e.jsxs("p",{children:[e.jsx("strong",{className:"text-white/75",children:"mode = MANUAL :"})," affichez le code ",e.jsx(s,{children:"ussdCode"})," renvoyé par le catalogue. Le client le compose sur son téléphone, puis saisit le code reçu dans votre formulaire."]}),e.jsxs("p",{children:[e.jsx("strong",{className:"text-white/75",children:"mode = API :"})," appelez ",e.jsx(s,{children:"POST /api/merchant/v1/otp"})," avec la clé PayIn. Le code est envoyé au numéro; demandez au client de vous le communiquer."]}),e.jsxs("p",{children:["Dans les deux cas, transmettez le code dans ",e.jsx(s,{children:"omOtp"})," à ",e.jsx(s,{children:"/payin"}),". Ne l’envoyez pas si le catalogue ne l’exige pas."]})]}),e.jsx("p",{className:"text-xs text-white/45",children:"Exemples de consignes OTP par pays. Le catalogue actif de votre compte reste la référence; ne réutilisez pas un code pour un autre pays."}),e.jsx("div",{className:"docs-table-wrap",children:e.jsxs("table",{className:"docs-table",children:[e.jsx("thead",{children:e.jsxs("tr",{children:[e.jsx("th",{children:"Pays"}),e.jsx("th",{children:"Opérateur"}),e.jsx("th",{children:"Mode"}),e.jsx("th",{children:"Instruction"})]})}),e.jsxs("tbody",{children:[e.jsxs("tr",{children:[e.jsx("td",{children:"Burkina Faso"}),e.jsx("td",{children:"ORANGE"}),e.jsx("td",{children:"MANUAL"}),e.jsx("td",{children:e.jsx(s,{children:"*144*4*6*montant#"})})]}),e.jsxs("tr",{children:[e.jsx("td",{children:"Côte d’Ivoire"}),e.jsx("td",{children:"ORANGE"}),e.jsx("td",{children:"MANUAL"}),e.jsx("td",{children:e.jsx(s,{children:"#144*82#"})})]}),e.jsxs("tr",{children:[e.jsx("td",{children:"Sénégal"}),e.jsx("td",{children:"ORANGE"}),e.jsx("td",{children:"MANUAL"}),e.jsx("td",{children:e.jsx(s,{children:"#144*391#"})})]}),e.jsxs("tr",{children:[e.jsx("td",{children:"Burkina Faso"}),e.jsx("td",{children:"WLIGDICASH"}),e.jsx("td",{children:"API"}),e.jsx("td",{children:e.jsx(s,{children:"POST /api/merchant/v1/otp"})})]})]})]})}),e.jsx(o,{lang:"json",title:"PayIn avec le code saisi par le client",code:ot}),e.jsx(o,{lang:"json",title:"Réponse sans code : OtpRequired",code:We}),e.jsx(o,{lang:"http",title:"Demander un code lorsque mode = API",code:Je}),e.jsxs("div",{className:"grid grid-cols-1 lg:grid-cols-2 gap-4",children:[e.jsx(o,{lang:"json",title:"Réponse : 202 Accepted",code:Xe}),e.jsx(o,{lang:"js",title:"Node.js Axios : demander un code",code:Ve})]}),e.jsx(o,{lang:"js",title:"Node.js Axios : envoyer omOtp au PayIn",code:dt}),e.jsxs(f,{type:"warn",children:["Un code OTP est temporaire et à usage unique. Ne le stockez pas et ne le demandez que si ",e.jsx(s,{children:"payin.otp.required"})," est vrai."]})]}),e.jsxs("div",{id:"flows-wave",className:"scroll-mt-24 space-y-4 pt-6",children:[e.jsx("h3",{className:"text-base font-bold text-blue-300 border-b border-blue-500/20 pb-2",children:"Wave : redirection avec le lien retourné"}),e.jsxs("p",{className:"text-white/50 text-sm leading-relaxed",children:["Vérifiez d’abord que Wave apparaît comme actif dans le catalogue. Quand la réponse PayIn contient ",e.jsx(s,{children:'flow: "WAVE"'})," et ",e.jsx(s,{children:"smsLink"}),", transmettez ce lien à votre interface client pour ouvrir la page de paiement."]}),e.jsx(E,{request:e.jsx(o,{lang:"json",title:"Requête Wave (CI)",code:it}),response:e.jsx(o,{lang:"json",title:"Réponse : flow WAVE et smsLink",code:lt})}),e.jsx(o,{lang:"js",title:"Node.js Axios : récupérer le smsLink",code:pt}),e.jsxs(f,{type:"info",children:["Ne construisez pas l’URL et ne supposez pas sa durée de validité. Utilisez le ",e.jsx(s,{children:"smsLink"})," exact renvoyé par YookPay, puis suivez la transaction par webhook ou par endpoint de statut."]})]})]}),e.jsx(q,{label:"Liens de paiement : YookLink",icon:B,color:"text-pink-400"}),e.jsxs(x,{id:"payment-links",children:[e.jsx(g,{icon:B,label:"Liens de paiement (YookLink)",color:"text-pink-400"}),e.jsxs("p",{className:"text-white/55 text-sm leading-relaxed",children:["Un ",e.jsx("strong",{className:"text-white/80",children:"YookLink"})," est une page de paiement hébergée par YookPay. Vos clients ouvrent le lien, choisissent leur opérateur, saisissent leur numéro et paient. Aucune intégration API n'est requise pour encaisser."]}),e.jsx("div",{className:"grid grid-cols-1 sm:grid-cols-3 gap-3",children:[{title:"Zéro intégration",desc:"Créez le lien depuis le tableau de bord. Partagez-le par SMS, WhatsApp, email ou QR code."},{title:"Multi-pays",desc:"Un seul lien accepte tous vos pays cibles : CI, CM, SN, CD. Le client choisit son pays."},{title:"Prix fixe ou libre",desc:"Prix fixe pour une commande précise, ou laissez le client saisir le montant (don, abonnement)."}].map(t=>e.jsxs("div",{className:"docs-feature-summary",children:[e.jsx("p",{className:"font-semibold",children:t.title}),e.jsx("p",{className:"text-xs text-white/45 leading-relaxed",children:t.desc})]},t.title))}),e.jsx(u,{id:"pl-create",label:"Créer un lien depuis le tableau de bord"}),e.jsx("div",{className:"rounded-xl border border-white/10 bg-white/[0.02] p-5 space-y-3",children:[{n:"1",t:"Tableau de bord → Liens de paiement → Nouveau lien"},{n:"2",t:"Donnez un titre, une description, une photo (optionnel), sélectionnez les pays acceptés"},{n:"3",t:'Choisissez "Prix fixe" (avec montant et devise) ou "Libre" (le client saisit le montant)'},{n:"4",t:"Copiez l'URL générée : https://pay.yookpay.com/pay/{token}"},{n:"5",t:"Partagez le lien avec vos clients. Il est actif immédiatement."}].map(t=>e.jsxs("div",{className:"flex items-start gap-3 text-sm",children:[e.jsx("div",{className:"h-5 w-5 rounded bg-pink-500/20 border border-pink-500/30 flex items-center justify-center text-pink-300 text-[11px] font-bold shrink-0 mt-0.5",children:t.n}),e.jsx("p",{className:"text-white/55 leading-relaxed",children:t.t})]},t.n))}),e.jsx(u,{id:"pl-pay",label:"Endpoint de paiement public (appelé par la page)"}),e.jsxs("p",{className:"text-white/50 text-sm leading-relaxed",children:["La page hébergée YookLink appelle cet endpoint depuis ",e.jsx(s,{children:"https://pay.yookpay.com"}),". En production, l'API refuse les requêtes POST venant d'une autre origine. Pour une interface marchande personnalisée, utilisez l'endpoint PayIn côté serveur avec votre clé API."]}),e.jsx(T,{method:"POST",path:"payment-links/public/{token}/pay",title:"Initier un paiement via un lien YookLink (public, sans authentification)",color:"blue"}),e.jsx(f,{type:"info",children:"La page YookLink guide le client à travers les étapes de paiement."}),e.jsx(D,{rows:[{name:"amount",type:"number",req:!0,desc:'Montant à payer. Si le lien est en "Prix fixe", doit correspondre exactement.',ex:"5000"},{name:"country",type:"string",req:!0,desc:"Code pays du client (doit faire partie des pays autorisés sur le lien).",ex:"CM"},{name:"operator",type:"string",req:!0,desc:"Opérateur Mobile Money du client.",ex:"MTN"},{name:"phone",type:"string",req:!0,desc:"Numéro Mobile Money du client, avec indicatif pays.",ex:"237687194830"},{name:"customerName",type:"string",req:!0,desc:"Nom du client, obligatoire.",ex:"Jane Doe"},{name:"email",type:"string",req:!0,desc:"Adresse email du client, obligatoire.",ex:"jane@example.com"},{name:"feeBearer",type:"string",req:!1,desc:'"SENDER" ou "RECIPIENT" (défaut : RECIPIENT). Le client supporte généralement les frais.',ex:"RECIPIENT"},{name:"omOtp",type:"string",req:!1,desc:"Code à usage unique, uniquement si le parcours de validation actif le demande.",ex:"123456"}]}),e.jsx(E,{request:e.jsx(o,{lang:"json",title:"Corps envoyé",code:yt}),response:e.jsx(o,{lang:"json",title:"Réponse 201",code:ft})}),e.jsx(C,{rows:[{name:"transaction.id",type:"integer",desc:"ID de la transaction. Utilisez-le pour le polling de statut."},{name:"transaction.status",type:"string",desc:'"PENDING", "SUCCESS", "FAILED" ou "EXPIRED" selon la confirmation reçue par YookPay.'},{name:"flow",type:"string",desc:'"STANDARD", "OTP", "WAVE", "QMONEY" ou "SOFTPAY". Indique le mécanisme déclenché.'},{name:"smsLink",type:"string?",desc:'URL Wave si flow = "WAVE". Redirigez le client vers cette URL.'},{name:"paymentLink",type:"string?",desc:"Lien externe retourné par le parcours actif. Redirigez le client lorsqu’il est présent."},{name:"pending",type:"boolean",desc:"true tant que le paiement n'est pas finalisé."},{name:"message",type:"string",desc:"Message lisible à afficher au client."}]}),e.jsx(u,{id:"pl-poll",label:"Polling de statut (transaction payment link)"}),e.jsxs("p",{className:"text-white/50 text-sm leading-relaxed",children:["Interrogez cet endpoint toutes les 5 secondes avec l'en-tête ",e.jsx(s,{children:"X-Payment-Link-Token"})," contenant le jeton du lien YookLink. Aucune clé API marchande n'est requise."]}),e.jsx(T,{method:"GET",path:"payment-links/public/tx/{transactionId}",title:"Vérifier le statut d'une transaction payment link (public)",color:"blue"}),e.jsx(o,{lang:"js",title:"Polling Node.js / Browser",code:`// Polling toutes les 5 secondes
async function pollStatus(txId, paymentLinkToken, onSuccess, onFailed) {
  const interval = setInterval(async () => {
    const r = await fetch(\`${m}/api/payment-links/public/tx/\${txId}\`, {
      headers: { "X-Payment-Link-Token": paymentLinkToken }
    });
    const { status } = await r.json();
    if (status === "SUCCESS") { clearInterval(interval); onSuccess(); }
    if (status === "FAILED" || status === "EXPIRED") { clearInterval(interval); onFailed(status); }
  }, 5000);
  // Timeout sécurité : arrêt après 10 min
  setTimeout(() => clearInterval(interval), 600_000);
}`}),e.jsx(o,{lang:"json",title:"Réponse du polling",code:jt})]}),e.jsxs(x,{id:"notifications",children:[e.jsx(g,{icon:ue,label:"Notifications webhook",color:"text-amber-400"}),e.jsxs("p",{className:"text-white/55 text-sm leading-relaxed",children:["YookPay utilise le même événement ",e.jsx(s,{children:"transaction.status_update"})," pour les deux opérations. ",e.jsx(s,{children:"data.type"})," distingue un encaissement ",e.jsx(s,{children:"DEPOSIT"})," d’un retrait ",e.jsx(s,{children:"WITHDRAWAL"}),"; une même URL peut recevoir les deux."]}),e.jsx(u,{id:"notif-webhook-payload",label:"Corps des notifications"}),e.jsxs("p",{className:"text-white/50 text-sm leading-relaxed",children:["L’URL ",e.jsx(s,{children:"notificationUrl"})," du PayIn ou Payout remplace l’URL par défaut enregistrée dans ",e.jsx("strong",{className:"text-white/70",children:"Paramètres → Webhooks marchands"}),". YookPay envoie un POST JSON à chaque mise à jour de statut."]}),e.jsxs("div",{className:"grid grid-cols-1 lg:grid-cols-2 gap-4",children:[e.jsx(o,{lang:"json",title:"PayIn : data.type = DEPOSIT",code:ut}),e.jsx(o,{lang:"json",title:"Payout : data.type = WITHDRAWAL",code:mt})]}),e.jsx(C,{rows:[{name:"event",type:"string",desc:"Nom stable de l’événement : transaction.status_update."},{name:"data.type",type:"string",desc:"DEPOSIT pour PayIn; WITHDRAWAL pour Payout."},{name:"data.reference",type:"string",desc:"Référence YookPay à associer à votre commande."},{name:"data.status",type:"string",desc:"PENDING, SUCCESS, FAILED ou EXPIRED selon le statut transmis."},{name:"data.amount / netAmount / fee",type:"string",desc:"Montants en chaîne dans la devise indiquée par currency."}]}),e.jsx(u,{id:"notif-signature",label:"Vérifier la signature HMAC-SHA256"}),e.jsxs("p",{className:"text-white/50 text-sm leading-relaxed",children:["Dans ",e.jsx("strong",{className:"text-white/70",children:"Paramètres → Webhooks marchands"}),", créez votre secret individuel. Copiez-le dans une variable serveur, par exemple ",e.jsx(s,{children:"YOOKPAY_WEBHOOK_SECRET"}),". Vous pouvez le renouveler; l’ancien secret cesse alors immédiatement de valider les nouveaux envois."]}),e.jsx(o,{lang:"http",title:"Headers reçus",code:xt}),e.jsx(o,{lang:"js",title:"Node.js Express : vérifier la signature",code:ht}),e.jsxs(f,{type:"info",children:["Calculez le HMAC sur les octets exacts du corps HTTP avant tout parsing JSON. Utilisez une comparaison à temps constant. Montez la route webhook avant le middleware général ",e.jsx(s,{children:"express.json()"}),"."]}),e.jsx(u,{id:"notif-idempotency",label:"Éviter les traitements en double"}),e.jsxs("p",{className:"text-white/50 text-sm leading-relaxed",children:["Votre endpoint doit être idempotent. Enregistrez atomiquement une clé unique composée de ",e.jsx(s,{children:"reference"}),", ",e.jsx(s,{children:"type"})," et ",e.jsx(s,{children:"status"}),", puis appliquez le changement commercial une seule fois. Une notification répétée déjà enregistrée reçoit une réponse 2xx sans recréditer le client."]}),e.jsx(o,{lang:"javascript",title:"Clé de déduplication conseillée",code:"const dedupeKey = `${data.reference}:${data.type}:${data.status}`;\n// Placez dedupeKey dans une colonne avec contrainte UNIQUE.\n// Insérez la clé et mettez à jour votre commande dans la même transaction."}),e.jsx(f,{type:"warn",children:"Vérifiez la signature et comparez référence, type, montant, devise et statut à votre commande avant toute action financière. Le statut HTTP du callback ne signifie pas que le paiement est réussi."}),e.jsxs("p",{className:"text-sm text-white/50 leading-relaxed",children:["YookPay ne garantit pas de calendrier de nouvelles tentatives automatiques. Si votre serveur était indisponible, gardez la transaction en attente et réconciliez-la avec ",e.jsxs(s,{children:["GET /api/merchant/v1/transaction/","{reference}"]})," ou ",e.jsxs(s,{children:["GET /api/merchant/v1/transaction/id/","{transactionId}"]}),". Répondez 2xx après l’enregistrement durable; retournez une erreur si le traitement n’a pas été sauvegardé."]}),e.jsx(u,{id:"notif-how",label:"Suivre une transaction"}),e.jsxs("p",{className:"text-sm text-white/50 leading-relaxed",children:["Utilisez le webhook pour recevoir les changements, l’endpoint de statut pour réconcilier une transaction, et le tableau de bord pour la consulter manuellement. Ne considérez que ",e.jsx(s,{children:"SUCCESS"})," comme une confirmation de paiement."]})]}),e.jsxs(x,{id:"statuses",children:[e.jsx(g,{icon:me,label:"Statuts de transaction",color:"text-cyan-400"}),e.jsx("p",{className:"text-white/50 text-sm",children:"Cycle de vie d'une transaction YookPay :"}),e.jsx("div",{className:"space-y-3",children:[{s:"PENDING",c:"text-yellow-400 border-yellow-500/25 bg-yellow-500/5",desc:"État initial retourné par l'API. La transaction est en cours; suivez son statut avec le webhook ou l’endpoint dédié."},{s:"SUCCESS",c:"text-green-400 border-green-500/25 bg-green-500/5",desc:"Transaction confirmée. Payin : votre wallet est crédité du netAmount. Payout : le destinataire reçoit le montant indiqué."},{s:"FAILED",c:"text-red-400 border-red-500/25 bg-red-500/5",desc:"La transaction n’a pas abouti. Pour un payout, le montant débité est automatiquement remboursé."},{s:"EXPIRED",c:"text-white/40 border-white/10 bg-white/[0.02]",desc:"Aucune confirmation reçue dans le délai imparti (8 minutes). Traité comme un FAILED. Payout : remboursement automatique."}].map(t=>e.jsxs("div",{className:`flex gap-4 rounded-xl border p-4 ${t.c}`,children:[e.jsx("code",{className:"font-mono font-bold text-sm w-20 shrink-0 mt-0.5",children:t.s}),e.jsx("p",{className:"text-xs text-white/55 leading-relaxed",children:t.desc})]},t.s))})]}),e.jsxs(x,{id:"errors",children:[e.jsx(g,{icon:re,label:"Codes d'erreur",color:"text-red-400"}),e.jsx("p",{className:"text-white/50 text-sm",children:"Toutes les erreurs retournent ce format JSON :"}),e.jsx(o,{lang:"json",title:"Format d'erreur",code:tt}),e.jsx("div",{className:"rounded-lg border border-white/10 overflow-hidden overflow-x-auto",children:e.jsxs("table",{className:"w-full text-xs min-w-[560px]",children:[e.jsx("thead",{className:"bg-white/[0.04] border-b border-white/10",children:e.jsx("tr",{children:["HTTP","error","Cause","Solution"].map(t=>e.jsx("th",{className:"text-left px-4 py-3 text-white/40 font-semibold",children:t},t))})}),e.jsx("tbody",{children:[["401","Unauthorized","En-tête x-api-key absent","Ajoutez l'en-tête x-api-key dans chaque requête."],["401","Unauthorized","Clé invalide, révoquée ou inactive","Vérifiez la clé. Régénérez si nécessaire dans le tableau de bord."],["401","Unauthorized","Mauvais type de clé (payin vs payout)","Utilisez YKP_IN_… pour /payin et YKP_OUT_… pour /payout."],["400","ValidationError","Champ manquant ou mauvais type","Vérifiez que tous les champs requis sont présents. amount doit être un entier."],["400","ValidationError","user_id absent ou invalide","Envoyez l’identifiant public à 9 chiffres de votre compte YookPay."],["403","MerchantIdentityMismatch","user_id ne correspond pas au propriétaire de la clé","Utilisez la clé du compte YookPay identifié dans le corps."],["400","ValidationError","Pays ou opérateur non supporté","Vérifiez les valeurs exactes dans le tableau Pays & Opérateurs."],["503","ServiceNotAvailable","Opération indisponible pour ces paramètres","Vérifiez les valeurs pays/opérateur et contactez le support YookPay."],["429","TooManyRequests","Limite de requêtes dépassée","Réduisez la fréquence des appels puis réessayez."],["400","InsufficientFunds","Solde wallet insuffisant (payout)","Rechargez votre wallet YookPay avant de relancer."],["400","WalletNotFound","Wallet dans cette devise introuvable","Contactez le support pour ouvrir un wallet dans la devise souhaitée."],["500","PayinFailed","Échec du traitement de l'encaissement","Réessayez plus tard. Contactez le support si le problème persiste."],["500","PayoutFailed","Échec du traitement du retrait","Le wallet sera remboursé automatiquement. Réessayez plus tard."]].map(([t,l,v,b])=>e.jsxs("tr",{className:"border-b border-white/5 hover:bg-white/[0.015] align-top",children:[e.jsx("td",{className:"px-4 py-3 font-mono text-red-400 font-bold whitespace-nowrap",children:t}),e.jsx("td",{className:"px-4 py-3 font-mono text-yellow-300 whitespace-nowrap text-[11px]",children:l}),e.jsx("td",{className:"px-4 py-3 text-white/45 leading-relaxed",children:v}),e.jsx("td",{className:"px-4 py-3 text-white/55 leading-relaxed",children:b})]},l+v))})]})})]}),e.jsxs(x,{id:"countries",children:[e.jsx(g,{icon:xe,label:"Pays, opérateurs et frais",color:"text-emerald-400"}),e.jsx("p",{className:"text-white/50 text-sm leading-relaxed",children:"Utilisez le catalogue marchand pour connaître les routes actives et les frais effectifs de votre compte. Il se met à jour selon les routes disponibles."}),e.jsx(u,{id:"catalog",label:"GET /catalog : routes et frais actifs"}),e.jsx("p",{className:"text-sm text-white/55 leading-relaxed",children:"Cet endpoint requiert une clé API PayIn ou Payout. Il retourne, par pays, la devise, les opérateurs actuellement actifs, les types d’opération et le taux total appliqué à votre compte, taxes incluses lorsqu’elles s’appliquent. Il ne retourne pas de détails internes de traitement."}),e.jsx(T,{method:"GET",path:"catalog",title:"Lister les routes et frais disponibles pour votre compte",color:"purple"}),e.jsx(o,{lang:"http",title:"Headers",code:`GET /api/merchant/v1/catalog HTTP/1.1
Host: api.yookpay.com
x-api-key: YKP_IN_votre_cle
Accept: application/json`}),e.jsx(o,{lang:"js",title:"Node.js Axios",code:Qe}),e.jsx(o,{lang:"json",title:"Réponse : structure du catalogue",code:$e}),e.jsx(C,{rows:[{name:"countries",type:"object",desc:"Pays présents dans le catalogue actif de votre compte."},{name:"currency",type:"string",desc:"Devise utilisée par le pays pour les transactions marchandes."},{name:"operators",type:"object",desc:"Opérateurs actifs; chaque entrée peut contenir payin, payout ou les deux."},{name:"payin.feeRate",type:"number",desc:"Taux total appliqué aux encaissements, taxes incluses lorsqu’elles s’appliquent."},{name:"payout.feeRate",type:"number",desc:"Taux total appliqué aux retraits, taxes incluses lorsqu’elles s’appliquent."},{name:"minFee / maxFee",type:"number?",desc:"Plancher et plafond éventuel du frais, exprimés dans la devise du pays."},{name:"payin.otp",type:"object?",desc:"Instructions OTP si la route active en publie : required, mode et ussdCode."}]}),e.jsxs(f,{type:"info",children:["Les taux du catalogue sont les frais totaux de votre compte, sans ventilation interne. La réponse de chaque transaction reste la référence pour son ",e.jsx(s,{children:"feeAmount"})," exact."]}),e.jsx("p",{className:"text-white/50 text-sm leading-relaxed",children:"Les tableaux suivants donnent des exemples de codes pays et opérateurs. Ils ne remplacent pas le catalogue dynamique, qui fait foi pour votre compte."}),e.jsxs("div",{className:"space-y-3",children:[e.jsxs("div",{className:"flex items-center gap-3",children:[e.jsx("div",{className:"h-px flex-1 bg-amber-500/20"}),e.jsx("span",{className:"text-xs font-bold uppercase tracking-widest text-amber-400 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20",children:"Zone XAF : Franc CFA (BEAC)"}),e.jsx("div",{className:"h-px flex-1 bg-amber-500/20"})]}),e.jsx("div",{className:"rounded-lg border border-white/10 overflow-hidden overflow-x-auto",children:e.jsxs("table",{className:"w-full text-xs min-w-[520px]",children:[e.jsx("thead",{className:"bg-white/[0.04] border-b border-white/10",children:e.jsx("tr",{children:["Pays","country","Indicatif","Opérateurs (operator)"].map(t=>e.jsx("th",{className:"text-left px-4 py-2.5 text-white/40 font-semibold",children:t},t))})}),e.jsx("tbody",{children:y.map(t=>e.jsxs("tr",{className:"border-b border-white/5 hover:bg-white/[0.015]",children:[e.jsx("td",{className:"px-4 py-3 whitespace-nowrap",children:t.name}),e.jsx("td",{className:"px-4 py-3",children:e.jsx("code",{className:"font-mono font-bold text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded",children:t.code})}),e.jsx("td",{className:"px-4 py-3 text-white/40 font-mono",children:t.dial}),e.jsx("td",{className:"px-4 py-3",children:e.jsx("div",{className:"flex flex-wrap gap-1",children:t.operators.map(l=>e.jsx("span",{className:"font-mono text-[11px] bg-white/5 border border-white/10 px-2 py-0.5 rounded text-white/60",children:l},l))})})]},t.code))})]})})]}),e.jsxs("div",{className:"space-y-3",children:[e.jsxs("div",{className:"flex items-center gap-3",children:[e.jsx("div",{className:"h-px flex-1 bg-emerald-500/20"}),e.jsx("span",{className:"text-xs font-bold uppercase tracking-widest text-emerald-400 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20",children:"Zone XOF : Franc CFA (BCEAO)"}),e.jsx("div",{className:"h-px flex-1 bg-emerald-500/20"})]}),e.jsx("div",{className:"rounded-lg border border-white/10 overflow-hidden overflow-x-auto",children:e.jsxs("table",{className:"w-full text-xs min-w-[520px]",children:[e.jsx("thead",{className:"bg-white/[0.04] border-b border-white/10",children:e.jsx("tr",{children:["Pays","country","Indicatif","Opérateurs (operator)"].map(t=>e.jsx("th",{className:"text-left px-4 py-2.5 text-white/40 font-semibold",children:t},t))})}),e.jsx("tbody",{children:Y.map(t=>e.jsxs("tr",{className:"border-b border-white/5 hover:bg-white/[0.015]",children:[e.jsx("td",{className:"px-4 py-3 whitespace-nowrap",children:t.name}),e.jsx("td",{className:"px-4 py-3",children:e.jsx("code",{className:"font-mono font-bold text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded",children:t.code})}),e.jsx("td",{className:"px-4 py-3 text-white/40 font-mono",children:t.dial}),e.jsx("td",{className:"px-4 py-3",children:e.jsx("div",{className:"flex flex-wrap gap-1",children:t.operators.map(l=>e.jsx("span",{className:"font-mono text-[11px] bg-white/5 border border-white/10 px-2 py-0.5 rounded text-white/60",children:l},l))})})]},t.code))})]})})]}),e.jsxs("div",{className:"space-y-3",children:[e.jsxs("div",{className:"flex items-center gap-3",children:[e.jsx("div",{className:"h-px flex-1 bg-orange-500/20"}),e.jsx("span",{className:"text-xs font-bold uppercase tracking-widest text-orange-400 px-3 py-1 rounded-full bg-orange-500/10 border border-orange-500/20",children:"Zone CDF : Franc congolais (Congo RDC)"}),e.jsx("div",{className:"h-px flex-1 bg-orange-500/20"})]}),e.jsx("div",{className:"rounded-lg border border-white/10 overflow-hidden overflow-x-auto",children:e.jsxs("table",{className:"w-full text-xs min-w-[520px]",children:[e.jsx("thead",{className:"bg-white/[0.04] border-b border-white/10",children:e.jsx("tr",{children:["Pays","country","Indicatif","Opérateurs (operator)"].map(t=>e.jsx("th",{className:"text-left px-4 py-2.5 text-white/40 font-semibold",children:t},t))})}),e.jsx("tbody",{children:k.map(t=>e.jsxs("tr",{className:"border-b border-white/5 hover:bg-white/[0.015]",children:[e.jsx("td",{className:"px-4 py-3 whitespace-nowrap",children:t.name}),e.jsx("td",{className:"px-4 py-3",children:e.jsx("code",{className:"font-mono font-bold text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded",children:t.code})}),e.jsx("td",{className:"px-4 py-3 text-white/40 font-mono",children:t.dial}),e.jsx("td",{className:"px-4 py-3",children:e.jsx("div",{className:"flex flex-wrap gap-1",children:t.operators.map(l=>e.jsx("span",{className:"font-mono text-[11px] bg-white/5 border border-white/10 px-2 py-0.5 rounded text-white/60",children:l},l))})})]},t.code))})]})})]}),e.jsxs("div",{className:"space-y-3",children:[e.jsxs("div",{className:"flex items-center gap-3",children:[e.jsx("div",{className:"h-px flex-1 bg-sky-500/20"}),e.jsx("span",{className:"text-xs font-bold uppercase tracking-widest text-sky-400 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/20",children:"Autres devises"}),e.jsx("div",{className:"h-px flex-1 bg-sky-500/20"})]}),e.jsx("div",{className:"rounded-lg border border-white/10 overflow-hidden overflow-x-auto",children:e.jsxs("table",{className:"w-full text-xs min-w-[620px]",children:[e.jsx("thead",{className:"bg-white/[0.04] border-b border-white/10",children:e.jsx("tr",{children:["Pays","country","Indicatif","Devise","Opérateurs (operator)"].map(t=>e.jsx("th",{className:"text-left px-4 py-2.5 text-white/40 font-semibold",children:t},t))})}),e.jsx("tbody",{children:A.map(t=>e.jsxs("tr",{className:"border-b border-white/5 hover:bg-white/[0.015]",children:[e.jsx("td",{className:"px-4 py-3 whitespace-nowrap",children:t.name}),e.jsx("td",{className:"px-4 py-3",children:e.jsx("code",{className:"font-mono font-bold text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded",children:t.code})}),e.jsx("td",{className:"px-4 py-3 text-white/40 font-mono",children:t.dial}),e.jsx("td",{className:"px-4 py-3 font-mono text-white/60",children:t.zone}),e.jsx("td",{className:"px-4 py-3",children:e.jsx("div",{className:"flex flex-wrap gap-1",children:t.operators.map(l=>e.jsx("span",{className:"font-mono text-[11px] bg-white/5 border border-white/10 px-2 py-0.5 rounded text-white/60",children:l},l))})})]},t.code))})]})})]}),e.jsxs("div",{className:"space-y-5 pt-4",children:[e.jsxs("div",{children:[e.jsx("h3",{className:"text-sm font-bold text-white/80 mb-1",children:"Exemples de requêtes par pays & opérateur"}),e.jsxs("p",{className:"text-white/45 text-xs leading-relaxed",children:["Sélectionnez un pays pour voir les corps de requête ",e.jsx(s,{children:"/payin"})," prêts à l'emploi pour chaque opérateur."]})]}),["XAF","XOF","CDF","AUTRES"].map(t=>{const l={XAF:"text-amber-400 border-amber-500/30 bg-amber-500/10",XOF:"text-emerald-400 border-emerald-500/30 bg-emerald-500/10",CDF:"text-orange-400 border-orange-500/30 bg-orange-500/10",AUTRES:"text-sky-400 border-sky-500/30 bg-sky-500/10"},v=J.filter(b=>t==="AUTRES"?!["XAF","XOF","CDF"].includes(b.zone):b.zone===t);return v.length===0?null:e.jsxs("div",{className:"space-y-2",children:[e.jsx("span",{className:`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border ${l[t]}`,children:t==="AUTRES"?"Autres devises":t}),e.jsx("div",{className:"flex flex-wrap gap-2",children:v.map(b=>e.jsx("button",{onClick:()=>c(b.country),className:`text-xs px-3 py-1.5 rounded-lg border font-medium transition-all ${r===b.country?"bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/20":"bg-white/[0.03] border-white/10 text-white/60 hover:bg-white/[0.07] hover:text-white/80"}`,children:b.name},b.country))})]},t)}),(()=>{const t=J.find(l=>l.country===r);return t?e.jsx("div",{className:"grid grid-cols-1 sm:grid-cols-2 gap-4",children:t.examples.map(l=>{const v=At[l.flow];return e.jsxs("div",{className:"space-y-2",children:[e.jsxs("div",{className:"flex items-center gap-2",children:[e.jsx("span",{className:"font-mono font-bold text-white/80 text-sm",children:l.operator}),e.jsx("span",{className:`text-[10px] font-bold px-2 py-0.5 rounded border ${v.cls}`,children:v.label})]}),l.note&&e.jsxs("div",{className:`flex gap-2 rounded-md border p-2.5 text-xs leading-relaxed ${l.flow==="OTP"?"border-orange-500/30 bg-orange-500/5 text-orange-300":l.flow==="WAVE"?"border-blue-500/30 bg-blue-500/5 text-blue-300":l.flow==="QMONEY"?"border-purple-500/30 bg-purple-500/5 text-purple-300":"border-indigo-500/30 bg-indigo-500/5 text-indigo-300"}`,children:[e.jsx(H,{className:"h-3.5 w-3.5 shrink-0 mt-0.5"}),l.note]}),e.jsx(o,{lang:"json",title:`POST /payin : ${t.country} · ${l.operator}`,code:Tt(t.country,l)})]},l.operator)})}):null})()]})]}),e.jsxs(x,{id:"security",children:[e.jsx(g,{icon:Ne,label:"Bonnes pratiques de sécurité",color:"text-blue-400"}),e.jsx("div",{className:"grid grid-cols-1 sm:grid-cols-2 gap-3",children:[{title:"Variables d'environnement",desc:"process.env.YOOKPAY_PAYIN_KEY en Node, os.environ en Python, getenv() en PHP. Jamais en dur dans le code."},{title:"Jamais côté client",desc:"Une clé dans du JS frontend, une app mobile ou un repo public peut être extraite et utilisée pour vider votre wallet."},{title:"Révoquer en cas de fuite",desc:"Tableau de bord → Clés API → Révoquer. Puis générez une nouvelle clé. N'attendez pas."},{title:"Stocker la référence",desc:"La référence YPY-… est l'unique identifiant d'une transaction. Persistez-la en base dès réception de la réponse."},{title:"Retry avec vérification",desc:"Avant de retenter, vérifiez via le dashboard si la transaction n'a pas déjà été créée pour éviter les doublons."},{title:"Validation côté serveur",desc:"Validez toujours le pays, l'opérateur et le téléphone depuis votre propre liste avant d'appeler l'API."}].map(t=>e.jsxs("div",{className:"flex gap-3 rounded-lg border border-white/10 bg-white/[0.02] p-4",children:[e.jsx(oe,{className:"h-4 w-4 text-green-400 shrink-0 mt-0.5"}),e.jsxs("div",{children:[e.jsx("p",{className:"font-semibold text-sm",children:t.title}),e.jsx("p",{className:"text-xs text-white/45 mt-1 leading-relaxed",children:t.desc})]})]},t.title))})]}),e.jsxs(x,{id:"faq",children:[e.jsx(g,{icon:je,label:"Questions fréquentes",color:"text-pink-400"}),e.jsx("div",{className:"space-y-2",children:[{q:"Pourquoi status est PENDING et non SUCCESS immédiatement ?",a:"La transaction nécessite un délai de confirmation. Suivez son statut avec votre webhook marchand ou l’endpoint de statut."},{q:"Comment savoir si un paiement a finalement réussi ou échoué ?",a:"Pour les paiements via API merchant : consultez Tableau de bord → Transactions et filtrez par référence (YPY-…). Pour les paiements via YookLink : interrogez GET /api/payment-links/public/tx/{id} toutes les 5 secondes avec l'en-tête X-Payment-Link-Token. Dans les deux cas, une notification in-app apparaît dans le tableau de bord dès confirmation."},{q:"Que se passe-t-il si une transaction PAYOUT échoue après que le wallet a été débité ?",a:"Le wallet est remboursé automatiquement. Le système d'expiration (8 minutes) ou le callback FAILED déclenchent le remboursement. Vous n'avez rien à faire."},{q:"Puis-je envoyer vers n'importe quel numéro ?",a:"Le numéro doit être actif sur l’opérateur indiqué et dans le pays correspondant. Un numéro inactif ou suspendu peut entraîner un échec."},{q:"Quelle devise utiliser pour le montant ?",a:"La devise est renvoyée dans le catalogue et dans la réponse de transaction. Ne déduisez pas la devise à partir du seul code pays. Envoyez un montant entier dans cette devise."},{q:"Existe-t-il un environnement sandbox pour tester ?",a:"L'API opère actuellement en mode production. Contactez le support YookPay pour discuter d'un accès sandbox dédié aux tests."},{q:"Puis-je avoir une clé Payin et une clé Payout en même temps ?",a:"Oui. Les deux clés sont indépendantes. Vous pouvez en avoir une de chaque type active simultanément sur votre compte."},{q:"Que signifie le champ metadata et comment l'utiliser ?",a:"C'est un objet JSON libre que vous associez à la transaction pour vos références internes (id commande, id utilisateur, etc.). Il est stocké et renvoyé dans la réponse. Il n'est pas utilisé par YookPay lui-même."},{q:"Comment lire les frais et les taxes ?",a:"feeRate est le taux total appliqué et feeAmount est le montant exact des frais. Quand une taxe s’applique, elle est calculée sur les frais marchands avant taxe, puis incluse dans ces totaux; l’API ne retourne pas de champ de taxe séparé."},{q:"Un même webhook peut-il recevoir PayIn et Payout ?",a:"Oui. Les deux utilisent transaction.status_update. Lisez data.type : DEPOSIT correspond au PayIn et WITHDRAWAL au Payout."},{q:"Comment éviter de traiter deux fois un webhook ?",a:"Enregistrez reference, type et status avec une contrainte unique et appliquez la mise à jour commerciale dans la même transaction. Un doublon déjà enregistré ne doit pas recréditer une commande."},{q:"Puis-je retrouver une transaction avec son ID numérique ?",a:"Oui. Utilisez GET /api/merchant/v1/transaction/id/{transactionId}, ou recherchez par référence avec GET /api/merchant/v1/transaction/{reference}."},{q:"YookPay renvoie-t-il automatiquement un webhook échoué ?",a:"Aucun calendrier de nouvelles tentatives automatiques n’est garanti. Gardez votre transaction en attente et consultez l’endpoint de statut si le callback n’a pas été reçu."}].map((t,l)=>e.jsxs("details",{className:"rounded-lg border border-white/10 bg-white/[0.02] group",children:[e.jsxs("summary",{className:"flex items-center justify-between gap-4 px-5 py-4 cursor-pointer list-none",children:[e.jsx("span",{className:"text-sm font-medium text-white/75",children:t.q}),e.jsx(_,{className:"h-4 w-4 text-white/25 shrink-0 group-open:rotate-90 transition-transform"})]}),e.jsx("div",{className:"px-5 pb-5 text-sm text-white/50 leading-relaxed border-t border-white/5 pt-4",children:t.a})]},l))})]}),e.jsxs("div",{className:"rounded-2xl border border-primary/25 bg-primary/10 p-8 text-center space-y-4",children:[e.jsx("h3",{className:"text-2xl font-extrabold",children:"Prêt à intégrer YookPay ?"}),e.jsx("p",{className:"text-white/50 text-sm max-w-md mx-auto leading-relaxed",children:"Créez votre compte, validez votre KYB, et lancez votre premier paiement Mobile Money en Afrique en moins d'une heure."}),e.jsxs("div",{className:"flex gap-3 justify-center flex-wrap",children:[e.jsx(R,{href:"/register",children:e.jsxs(I,{className:"bg-primary hover:bg-primary/90 text-primary-foreground gap-2 h-10 px-5",children:["Créer un compte gratuit ",e.jsx(_,{className:"h-4 w-4"})]})}),e.jsx(R,{href:"/login",children:e.jsx(I,{variant:"outline",className:"border-white/20 text-white/70 hover:bg-white/5 hover:text-white h-10 px-5",children:"Se connecter"})})]})]})]})]}),e.jsxs("footer",{className:"border-t border-white/8 mt-10 py-6 text-center text-xs text-white/25",children:["© ",new Date().getFullYear()," YookPay · API Documentation v1 ·"," ",e.jsx(R,{href:"/",className:"hover:text-white/50 transition-colors",children:"Accueil"})]})]})}export{qt as default};
