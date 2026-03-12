
package com.dms.search.repository;

import com.dms.search.entity.DocumentIndex;
import org.springframework.data.elasticsearch.repository.ElasticsearchRepository;

public interface SearchRepository extends ElasticsearchRepository<DocumentIndex, String> {
}
