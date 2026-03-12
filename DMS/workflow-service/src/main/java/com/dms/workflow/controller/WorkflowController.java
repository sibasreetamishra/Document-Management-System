
package com.dms.workflow.controller;

import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/workflow")
public class WorkflowController{

@PostMapping("/approve/{id}")
public String approve(@PathVariable String id){
return "Document "+id+" approved";
}

@PostMapping("/reject/{id}")
public String reject(@PathVariable String id){
return "Document "+id+" rejected";
}
}
