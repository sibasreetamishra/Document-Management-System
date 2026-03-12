
package com.dms.search.controller;

import com.dms.search.entity.DocumentIndex;
import com.dms.search.repository.SearchRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/search")
public class SearchController {

    @Autowired
    SearchRepository repo;

    @PostMapping("/index")
    public Object index(@RequestParam String id, @RequestParam String name) {
        DocumentIndex d = new DocumentIndex();
        d.setId(id);
        d.setName(name);
        return repo.save(d);
    }

    @GetMapping("/{id}")
    public Object get(@PathVariable String id) {
        return repo.findById(id);
    }
}
